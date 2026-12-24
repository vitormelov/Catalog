// Busca a lista de episódios: tenta Jikan (MyAnimeList) e, se falhar, Kitsu. Ambos gratuitos e sem chave.

export type EpisodeData = {
  number: number;
  title: string | null;
  titleJapanese: string | null;
  aired: Date | null;
  filler: boolean;
  recap: boolean;
  malScore: number | null;
  thumbnail: string | null;
};

export type EpisodeSource = "jikan" | "kitsu";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string, timeoutMs = 10000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs)});
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return res.json();
}

type JikanEp = {
  mal_id: number;
  title: string | null;
  title_japanese: string | null;
  aired: string | null;
  score: number | null;
  filler: boolean;
  recap: boolean;
};

async function fromJikan(malId: number): Promise<EpisodeData[]> {
  const out: EpisodeData[] = [];
  for (let page = 1; page <= 30; page++) {
    let json;
    for (let attempt = 0; ; attempt++) {
      try {
        json = await getJson(`https://api.jikan.moe/v4/anime/${malId}/episodes?page=${page}`, 8000);
        break;
      } catch (e) {
        if (attempt >= 1 || page === 1) throw e;
        await sleep(1200);
      }
    }
    for (const e of json.data as JikanEp[]) {
      out.push({
        number: e.mal_id,
        title: e.title,
        titleJapanese: e.title_japanese,
        aired: e.aired ? new Date(e.aired) : null,
        filler: !!e.filler,
        recap: !!e.recap,
        malScore: e.score,
        thumbnail: null,
      });
    }
    if (!json.pagination?.has_next_page) break;
    await sleep(400); // limite do Jikan: 3 req/s
  }
  return out;
}

type KitsuEp = {
  attributes: {
    number: number | null;
    canonicalTitle: string | null;
    titles: Record<string, string>;
    airdate: string | null;
    thumbnail: { original?: string; large?: string; medium?: string } | null;
  };
};

async function kitsuIdFor(anilistId: number, malId: number | null): Promise<string | null> {
  const tries: [string, number][] = [["anilist/anime", anilistId]];
  if (malId) tries.push(["myanimelist/anime", malId]);
  for (const [site, id] of tries) {
    const json = await getJson(
      `https://kitsu.app/api/edge/mappings?filter[externalSite]=${site}&filter[externalId]=${id}&include=item`,
    );
    const item = (json.included as { type: string; id: string }[] | undefined)?.find((i) => i.type === "anime");
    if (item) return item.id;
  }
  return null;
}

async function fromKitsu(anilistId: number, malId: number | null): Promise<EpisodeData[]> {
  const kitsuId = await kitsuIdFor(anilistId, malId);
  if (!kitsuId) return [];
  const base = `https://kitsu.app/api/edge/anime/${kitsuId}/episodes?sort=number&page[limit]=20`;
  const first = await getJson(`${base}&page[offset]=0`);
  const count: number = first.meta?.count ?? 0;
  const pages: KitsuEp[][] = [first.data];
  const offsets: number[] = [];
  for (let off = 20; off < count; off += 20) offsets.push(off);
  for (let i = 0; i < offsets.length; i += 5) {
    const batch = await Promise.all(offsets.slice(i, i + 5).map((off) => getJson(`${base}&page[offset]=${off}`)));
    pages.push(...batch.map((b) => b.data));
  }
  const out: EpisodeData[] = [];
  for (const e of pages.flat()) {
    const a = e.attributes;
    if (a.number == null) continue;
    const t = a.titles ?? {};
    out.push({
      number: a.number,
      title: a.canonicalTitle || t.en || t.en_us || t.en_jp || null,
      titleJapanese: t.ja_jp ?? null,
      aired: a.airdate ? new Date(a.airdate) : null,
      filler: false,
      recap: false,
      malScore: null,
      thumbnail: a.thumbnail?.original ?? a.thumbnail?.large ?? null,
    });
  }
  return out;
}

/** Junta Jikan (títulos, filler, nota MAL) com Kitsu (miniaturas), o que estiver disponível. */
export async function fetchEpisodeList(anilistId: number, malId: number | null): Promise<{ episodes: EpisodeData[]; sources: EpisodeSource[] }> {
  const [jikan, kitsu] = await Promise.allSettled([
    malId ? fromJikan(malId) : Promise.resolve([] as EpisodeData[]),
    fromKitsu(anilistId, malId),
  ]);
  if (jikan.status === "rejected") console.warn("[episódios] Jikan falhou:", String(jikan.reason));
  if (kitsu.status === "rejected") console.warn("[episódios] Kitsu falhou:", String(kitsu.reason));
  const j = jikan.status === "fulfilled" ? jikan.value : [];
  const k = kitsu.status === "fulfilled" ? kitsu.value : [];
  const sources: EpisodeSource[] = [];
  if (j.length) sources.push("jikan");
  if (k.length) sources.push("kitsu");

  const byNumber = new Map<number, EpisodeData>();
  for (const e of k) byNumber.set(e.number, e);
  for (const e of j) {
    const prev = byNumber.get(e.number);
    byNumber.set(e.number, { ...e, thumbnail: prev?.thumbnail ?? null, title: e.title ?? prev?.title ?? null });
  }
  return { episodes: [...byNumber.values()].sort((a, b) => a.number - b.number), sources };
}
