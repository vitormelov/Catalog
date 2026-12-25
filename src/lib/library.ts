import type { Work } from "@/components/WorksRanking";
import type { HubCharacter } from "@/components/personagens/types";
import { db } from "@/lib/db";
import { scoreTier } from "@/lib/tiers";

export const loadEntries = (userId: number) => db.entry.findMany({ where: { userId }, include: { media: true } });
type FullEntry = Awaited<ReturnType<typeof loadEntries>>[number];

/** Só planejada e sem nota não entra no ranking, porque a pessoa ainda não viu */
export const rankable = (all: FullEntry[]) =>
  all.filter((e) => e.status !== "PLANNING" || e.score != null);

export const toWork = (e: FullEntry): Work => ({
  id: e.mediaId,
  name: e.media.title,
  image: e.media.coverImage,
  type: e.media.type,
  score: e.score,
  tier: scoreTier(e.score),
  position: e.position,
  placed: e.placed,
});

/** Personagens das obras dessa pessoa, com o tier que ela deu */
export async function loadCharacters(userId: number): Promise<HubCharacter[]> {
  const inLibrary = { entries: { some: { userId } } };
  const rows = await db.character.findMany({
    where: { media: { some: { media: inLibrary } } },
    include: {
      ratings: { where: { userId } },
      media: { where: { media: inLibrary }, include: { media: { select: { id: true, title: true, type: true, color: true } } } },
    },
    orderBy: { id: "asc" },
  });
  return rows.map((c) => {
    const mine = c.ratings[0];
    return {
      id: c.id,
      anilistId: c.anilistId,
      name: c.name,
      nameNative: c.nameNative,
      image: c.image,
      customImage: mine?.customImage ?? null,
      gender: c.gender,
      age: c.age,
      tier: mine?.tier ?? null,
      note: mine?.note ?? null,
      favorite: mine?.favorite ?? false,
      position: mine?.position ?? 0,
      placed: mine?.placed ?? false,
      obras: c.media.map((mc) => ({ ...mc.media, role: mc.role })),
    };
  });
}
