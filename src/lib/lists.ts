import { db } from "@/lib/db";
import { youtubeThumb } from "@/lib/youtube";

export const KIND_LABELS: Record<string, string> = {
  CHARACTER: "Personagens",
  MEDIA: "Obras",
  SCENE: "Cenas",
  FREE: "Livre (texto)",
};

export type Candidate = { refId: number; title: string; subtitle: string; image: string | null; score: number | null; tier?: string | null };

/** Tudo do catálogo dessa pessoa que pode entrar numa lista desse tipo */
export async function candidatesFor(userId: number, kind: string, onlyIds?: number[]): Promise<Candidate[]> {
  const idFilter = onlyIds ? { id: { in: onlyIds } } : {};
  const inLibrary = { entries: { some: { userId } } };
  const mine = { where: { userId } };
  switch (kind) {
    case "CHARACTER": {
      const rows = await db.character.findMany({
        where: { ...idFilter, media: { some: { media: inLibrary } } },
        include: { ratings: mine, media: { where: { media: inLibrary }, include: { media: { select: { title: true } } } } },
      });
      return rows.map((c) => ({ refId: c.id, title: c.name, subtitle: [...new Set(c.media.map((m) => m.media.title))].join(", "), image: c.ratings[0]?.customImage ?? c.image, score: null, tier: c.ratings[0]?.tier ?? null }));
    }
    case "MEDIA": {
      const rows = await db.media.findMany({ where: { ...idFilter, ...inLibrary }, include: { entries: mine } });
      return rows.map((m) => ({ refId: m.id, title: m.title, subtitle: m.type === "ANIME" ? "Anime" : "Mangá", image: m.coverImage, score: m.entries[0]?.score ?? null }));
    }
    case "SCENE": {
      const rows = await db.scene.findMany({ where: { ...idFilter, userId }, include: { media: { select: { title: true, coverImage: true } } } });
      return rows.map((s) => ({ refId: s.id, title: s.title, subtitle: s.media.title, image: s.youtubeId ? youtubeThumb(s.youtubeId) : s.media.coverImage, score: null }));
    }
    default:
      return [];
  }
}

type RawItem = { id: number; refId: number | null; text: string | null; comment: string | null };

/** Junta os itens de uma lista com o nome e a imagem do que cada um aponta */
export function listItems(list: { kind: string; items: RawItem[] }, candidates: Candidate[]) {
  const byId = new Map(candidates.map((c) => [c.refId, c]));
  return list.items.map((i) => {
    const c = i.refId != null ? byId.get(i.refId) : undefined;
    return {
      id: i.id,
      refId: i.refId,
      title: list.kind === "FREE" ? (i.text ?? "") : (c?.title ?? "Item removido do catálogo"),
      subtitle: c?.subtitle ?? null,
      image: c?.image ?? null,
      score: c?.score ?? null,
      tier: c?.tier ?? null,
      comment: i.comment,
    };
  });
}
