import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { areFriends } from "@/lib/friends";

/** Abre o perfil de alguém: só a própria pessoa e os amigos passam. Para os outros é como se não existisse */
export async function openProfile(username: string) {
  const me = await requireUser();
  const user = await db.user.findUnique({ where: { username: username.toLowerCase() }, select: { id: true, username: true, name: true } });
  if (!user || (user.id !== me.id && !(await areFriends(me.id, user.id)))) notFound();
  return { me, user };
}

/** Para onde levam as obras do amigo: a sua página, se você também tem; senão, a busca para adicionar */
export async function friendLinks(meId: number, friendId: number) {
  const rows = await db.media.findMany({
    where: { entries: { some: { userId: friendId } } },
    select: { id: true, title: true, type: true, entries: { where: { userId: meId }, select: { id: true } } },
  });
  return new Map(rows.map((m) => [m.id, m.entries.length ? `/obra/${m.id}` : `/buscar?${new URLSearchParams({ q: m.title, tipo: m.type })}`]));
}
