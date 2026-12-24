import { db } from "@/lib/db";

export const between = (a: number, b: number) => ({ OR: [{ fromId: a, toId: b }, { fromId: b, toId: a }] });

export async function areFriends(a: number, b: number) {
  return !!(await db.friendship.findFirst({ where: { accepted: true, ...between(a, b) }, select: { id: true } }));
}
