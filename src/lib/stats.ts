import type { loadEntries } from "@/lib/library";
import { formatLabel, genreLabel } from "@/lib/labels";

type FullEntry = Awaited<ReturnType<typeof loadEntries>>[number];
type Extra = { duration: number | null; studios: string[] };

/**
 * Duração do episódio e estúdio, que não ficam no nosso banco. A resposta fica guardada por 30 dias.
 * null = a AniList não respondeu
 */
export async function animeExtras(anilistIds: number[]): Promise<Map<number, Extra> | null> {
  const ids = [...new Set(anilistIds)].sort((a, b) => a - b);
  const pages = Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) => ids.slice(i * 50, i * 50 + 50));
  try {
    const found = await Promise.all(
      pages.map(async (page) => {
        const res = await fetch("https://graphql.anilist.co", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            query: "query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids) { id duration studios(isMain: true) { nodes { name } } } } }",
            variables: { ids: page },
          }),
          cache: "force-cache",
          next: { revalidate: 60 * 60 * 24 * 30 },
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { data: { Page: { media: { id: number; duration: number | null; studios: { nodes: { name: string }[] } }[] } } };
        return json.data.Page.media;
      }),
    );
    return new Map(found.flat().map((m) => [m.id, { duration: m.duration, studios: m.studios.nodes.map((s) => s.name) }]));
  } catch (e) {
    console.error("Gráficos: a AniList não respondeu", e);
    return null;
  }
}

export type Group = { name: string; count: number; mean: number | null };

const mean = (n: number[]) => (n.length ? n.reduce((s, x) => s + x, 0) / n.length : null);

function group(entries: FullEntry[], keys: (e: FullEntry) => string[]): Group[] {
  const m = new Map<string, FullEntry[]>();
  for (const e of entries) for (const k of keys(e)) m.set(k, [...(m.get(k) ?? []), e]);
  return [...m]
    .map(([name, list]) => ({ name, count: list.length, mean: mean(list.flatMap((e) => e.score ?? [])) }))
    .sort((a, b) => b.count - a.count || (b.mean ?? -1) - (a.mean ?? -1) || a.name.localeCompare(b.name));
}

/** Colunas de `from` a `to`, com zero nos buracos, para a distância entre elas ser verdadeira */
function columns(values: number[], step: number, from: number, to: number) {
  const out: { value: number; count: number }[] = [];
  for (let v = from; v <= to; v += step) out.push({ value: v, count: values.filter((x) => x === v).length });
  return out;
}

/** Números de um tipo só (animes ou mangás). O que ainda está em "quero assistir/ler" só conta na situação */
export function computeStats(entries: FullEntry[], extras: Map<number, Extra> | null) {
  const seen = entries.filter((e) => e.status !== "PLANNING");
  const scored = entries.flatMap((e) => (e.score == null ? [] : [{ id: e.mediaId, title: e.media.title, score: e.score, public: e.media.averageScore }]));
  const scores = scored.map((e) => e.score);
  const works = seen.map((e) => ({
    id: e.mediaId,
    title: e.media.title,
    progress: e.progress,
    minutes: e.progress * (extras?.get(e.media.anilistId)?.duration ?? 0),
    noDuration: e.progress > 0 && !extras?.get(e.media.anilistId)?.duration,
  }));
  const compared = scored.flatMap((e) => (e.public == null ? [] : [{ ...e, public: e.public / 10, diff: e.score - e.public / 10 }]));
  const decades = seen.flatMap((e) => (e.media.seasonYear ? Math.floor(e.media.seasonYear / 10) * 10 : []));
  const finished = seen.flatMap((e) => (e.status === "COMPLETED" && e.finishedAt ? e.finishedAt.getUTCFullYear() : []));

  return {
    seen: seen.length,
    status: (s: string) => entries.filter((e) => e.status === s).length,
    progress: seen.reduce((s, e) => s + e.progress, 0),
    volumes: seen.reduce((s, e) => s + e.progressVolumes, 0),
    noProgress: seen.filter((e) => e.status === "COMPLETED" && e.progress === 0).length,
    minutes: extras && works.reduce((s, w) => s + w.minutes, 0),
    noDuration: works.filter((w) => w.noDuration).length,
    favorites: entries.filter((e) => e.favorite).length,
    mean: mean(scores),
    scored: scores.length,
    scores: scores.length ? columns(scores, 0.5, Math.min(...scores), 10) : [],
    works,
    genres: group(seen, (e) => (JSON.parse(e.media.genres) as string[]).map(genreLabel)),
    formats: group(seen, (e) => (e.media.format ? [formatLabel(e.media.format)] : [])),
    studios: group(seen, (e) => extras?.get(e.media.anilistId)?.studios ?? []),
    decades: decades.length ? columns(decades, 10, Math.min(...decades), Math.max(...decades)) : [],
    finished: finished.length ? columns(finished, 1, Math.min(...finished), Math.max(...finished)) : [],
    publicMean: mean(compared.map((c) => c.public)),
    myComparedMean: mean(compared.map((c) => c.score)),
    above: compared.filter((c) => c.diff >= 0.5).sort((a, b) => b.diff - a.diff).slice(0, 5),
    below: compared.filter((c) => c.diff <= -0.5).sort((a, b) => a.diff - b.diff).slice(0, 5),
  };
}
