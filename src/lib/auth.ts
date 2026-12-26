import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { retryConnection } from "@/lib/retry";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const DAYS = 60;
const COST = { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, fail) => scrypt(password.normalize("NFKC"), salt, 64, COST, (e, key) => (e ? fail(e) : ok(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${(await derive(password, salt)).toString("base64url")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(".").map((x) => Buffer.from(x, "base64url"));
  return timingSafeEqual(await derive(password, salt), key);
}

/** O banco guarda só o resumo do código: quem ler o banco não consegue entrar com ele */
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 86400_000);
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  await db.session.create({ data: { id: digest(token), userId, expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: digest(token) } });
  jar.delete(SESSION_COOKIE);
}

export type Me = { id: number; username: string; name: string };

/** Quem está usando o site (uma consulta por requisição), ou null */
export const getUser = cache(async (): Promise<Me | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await retryConnection(() =>
    db.session.findUnique({
      where: { id: digest(token) },
      select: { expiresAt: true, user: { select: { id: true, username: true, name: true } } },
    }),
  );
  return session && session.expiresAt > new Date() ? session.user : null;
});

/** Toda tela e toda ação com dados pessoais começa por aqui */
export async function requireUser(): Promise<Me> {
  return (await getUser()) ?? redirect("/entrar");
}
