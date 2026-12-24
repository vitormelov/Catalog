"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { between } from "@/lib/friends";
import type { FormState } from "@/app/entrar/actions";

export async function requestFriend(_: FormState, f: FormData): Promise<FormState> {
  const me = await requireUser();
  const username = String(f.get("username") ?? "").trim().toLowerCase().replace(/^@/, "");
  if (!username) return { error: "Escreva o usuário do seu amigo." };
  if (username === me.username) return { username, error: "Esse é você." };
  const other = await db.user.findUnique({ where: { username }, select: { id: true, name: true } });
  if (!other) return { username, error: `Ninguém com o usuário @${username}. Confira como ele se escreve.` };

  const existing = await db.friendship.findFirst({ where: between(me.id, other.id), orderBy: { accepted: "desc" } });
  if (existing?.accepted) return { error: `Você e ${other.name} já são amigos.` };
  if (existing?.fromId === me.id) return { error: `Você já mandou um pedido para ${other.name}. Falta aceitar.` };
  revalidatePath("/amigos");
  if (existing) {
    // a pessoa já tinha pedido: os dois querem
    await db.friendship.update({ where: { id: existing.id }, data: { accepted: true } });
    return { ok: `Agora você e ${other.name} são amigos.` };
  }
  await db.friendship.create({ data: { fromId: me.id, toId: other.id } });
  return { ok: `Pedido enviado para ${other.name}.` };
}

export async function acceptFriend(id: number) {
  const me = await requireUser();
  await db.friendship.updateMany({ where: { id: Number(id), toId: me.id }, data: { accepted: true } });
  revalidatePath("/", "layout");
}

/** Recusa um pedido, cancela o seu ou desfaz a amizade */
export async function removeFriend(userId: number) {
  const me = await requireUser();
  await db.friendship.deleteMany({ where: between(me.id, Number(userId)) });
  revalidatePath("/", "layout");
}
