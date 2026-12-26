"use server";

import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { checkPassword, endSession, hashPassword, requireUser, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { retryConnection } from "@/lib/retry";

export type FormState = { error?: string; ok?: string; username?: string; email?: string };

const MAX_FAILS = 10;
const LOCK_MINUTES = 15;

const text = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const cleanUsername = (s: string) => s.trim().toLowerCase().replace(/^@/, "");
const cleanEmail = (s: string) => s.trim().toLowerCase();
const emailProblem = (e: string) => (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? "Confira o e-mail: ele precisa ser como nome@exemplo.com." : null);
/** Qual campo único já estava em uso, se o erro for esse */
const taken = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" ? (String(e.meta?.target).includes("email") ? "email" : "username") : null;
const EMAIL_TAKEN = "Esse e-mail já tem uma conta. Tente entrar.";
const passwordProblem = (p: string) => (p.length < 8 ? "A senha precisa de pelo menos 8 caracteres." : p.length > 200 ? "A senha é longa demais." : null);

export async function register(_: FormState, f: FormData): Promise<FormState> {
  const username = cleanUsername(text(f, "username"));
  const email = cleanEmail(text(f, "email"));
  const password = text(f, "password");
  const back = { username, email };
  const invite = process.env.CODIGO_CONVITE;
  if (invite && text(f, "invite").trim() !== invite) return { ...back, error: "Código de convite incorreto." };
  const badEmail = emailProblem(email);
  if (badEmail) return { ...back, error: badEmail };
  if (!/^[a-z0-9_]{3,20}$/.test(username)) return { ...back, error: "O usuário precisa ter de 3 a 20 letras sem acento, números ou _." };
  const problem = passwordProblem(password);
  if (problem) return { ...back, error: problem };
  if (password !== text(f, "confirm")) return { ...back, error: "As duas senhas não são iguais." };

  let user;
  try {
    user = await db.user.create({ data: { username, email, name: username, passwordHash: await hashPassword(password) } });
  } catch (e) {
    const field = taken(e);
    if (field) return { ...back, error: field === "email" ? EMAIL_TAKEN : "Esse usuário já existe. Escolha outro." };
    throw e;
  }
  await startSession(user.id);
  redirect("/");
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const username = cleanUsername(text(f, "username"));
  const password = text(f, "password").slice(0, 200);
  const wrong = { username, error: "Usuário, e-mail ou senha incorretos." };
  // usuário não tem @ no meio, então um campo só serve para os dois
  const user = await retryConnection(() => db.user.findUnique({ where: username.includes("@") ? { email: username } : { username } }));
  if (!user) {
    await hashPassword(password); // mesmo tempo de resposta, exista o usuário ou não
    return wrong;
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { username, error: `Muitas tentativas. Espere ${LOCK_MINUTES} minutos e tente de novo.` };
  if (!(await checkPassword(password, user.passwordHash))) {
    const { failedLogins } = await db.user.update({ where: { id: user.id }, data: { failedLogins: { increment: 1 } } });
    if (failedLogins >= MAX_FAILS) {
      await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } });
    }
    return wrong;
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/entrar");
}

export async function changeName(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser();
  const name = text(f, "name").trim();
  if (!name || name.length > 40) return { error: "Escreva um nome de até 40 letras." };
  await db.user.update({ where: { id: me.id }, data: { name } });
  return { ok: "Nome salvo." };
}

export async function changeEmail(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser();
  const email = cleanEmail(text(f, "email"));
  const problem = emailProblem(email);
  if (problem) return { email, error: problem };
  const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await checkPassword(text(f, "current").slice(0, 200), passwordHash))) return { email, error: "A senha não confere." };
  try {
    await db.user.update({ where: { id: me.id }, data: { email } });
  } catch (e) {
    if (taken(e)) return { email, error: "Esse e-mail já é de outra conta." };
    throw e;
  }
  return { email, ok: "E-mail salvo." };
}

/** Troca a senha e desconecta os outros aparelhos */
export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser();
  const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await checkPassword(text(f, "current").slice(0, 200), passwordHash))) return { error: "A senha atual não confere." };
  const password = text(f, "password");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (password !== text(f, "confirm")) return { error: "As duas senhas não são iguais." };
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(password) } });
  await db.session.deleteMany({ where: { userId: me.id } });
  await startSession(me.id);
  return { ok: "Senha trocada. Os outros aparelhos foram desconectados." };
}
