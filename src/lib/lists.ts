import { db } from "@/lib/db";
import { youtubeThumb } from "@/lib/youtube";

export const KIND_LABELS: Record<string, string> = {
  CHARACTER: "Personagens",
  MEDIA: "Obras",
  EPISODE: "Episódios",
  ARC: "Arcos",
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
    case "EPISODE": {
      const rows = await db.episode.findMany({
        where: { ...idFilter, media: inLibrary },
        include: { ratings: mine, media: { select: { title: true } } },
        orderBy: [{ mediaId: "asc" }, { number: "asc" }],
      });
      return rows.map((e) => ({ refId: e.id, title: `Ep ${e.number}${e.title ? ` · ${e.title}` : ""}`, subtitle: e.media.title, image: e.thumbnail, score: e.ratings[0]?.score ?? null }));
    }
    case "ARC": {
      const rows = await db.arc.findMany({ where: { ...idFilter, userId }, include: { media: { select: { title: true, coverImage: true, type: true } } } });
      return rows.map((a) => ({
        refId: a.id,
        title: a.name,
        subtitle: `${a.media.title} · ${a.media.type === "ANIME" ? "eps" : "caps"} ${a.start}–${a.end}`,
        image: a.media.coverImage,
        score: a.score,
      }));
    }
    case "SCENE": {
      const rows = await db.scene.findMany({ where: { ...idFilter, userId }, include: { media: { select: { title: true } } } });
      return rows.map((s) => ({ refId: s.id, title: s.title, subtitle: s.media.title, image: s.image ?? (s.youtubeId ? youtubeThumb(s.youtubeId) : null), score: s.score }));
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
