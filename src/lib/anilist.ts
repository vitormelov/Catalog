// Cliente da AniList (GraphQL, gratuito, sem chave). Limite ~90 req/min.
const ENDPOINT = "https://graphql.anilist.co";

export type MediaType = "ANIME" | "MANGA";

export type AniMedia = {
  id: number;
  idMal: number | null;
  type: MediaType;
  title: { romaji: string; english: string | null; native: string | null };
  coverImage: { extraLarge: string | null; large: string | null; color: string | null };
  bannerImage: string | null;
  description: string | null;
  format: string | null;
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  status: string | null;
  seasonYear: number | null;
  startDate: { year: number | null };
  genres: string[];
  averageScore: number | null;
  nextAiringEpisode: { episode: number } | null;
};

const MEDIA_FIELDS = `
  id idMal type
  title { romaji english native }
  coverImage { extraLarge large color }
  bannerImage
  description(asHtml: false)
  format episodes chapters volumes status seasonYear
  startDate { year }
  genres averageScore
  nextAiringEpisode { episode }
`;

async function query<T>(q: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: q, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) {
    const msg = json.errors?.[0]?.message ?? `HTTP ${res.status}`;
    throw new Error(`AniList: ${msg}`);
  }
  return json.data as T;
}

export async function searchMedia(search: string, type?: MediaType): Promise<AniMedia[]> {
  const data = await query<{ Page: { media: AniMedia[] } }>(
    `query ($search: String, $type: MediaType) {
      Page(perPage: 30) {
        media(search: $search, type: $type, sort: SEARCH_MATCH, isAdult: false) { ${MEDIA_FIELDS} }
      }
    }`,
    { search, type },
  );
  return data.Page.media;
}

export async function getMedia(id: number): Promise<AniMedia> {
  const data = await query<{ Media: AniMedia }>(
    `query ($id: Int) { Media(id: $id) { ${MEDIA_FIELDS} } }`,
    { id },
  );
  return data.Media;
}

export function cleanDescription(text: string | null): string | null {
  if (!text) return null;
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Quantos episódios já foram lançados (total se acabou; senão o anterior ao próximo a sair). */
export function airedEpisodes(m: AniMedia): number | null {
  if (m.nextAiringEpisode) return m.nextAiringEpisode.episode - 1;
  return m.episodes;
}

export type AniCharacterEdge = {
  role: "MAIN" | "SUPPORTING" | "BACKGROUND";
  node: {
    id: number;
    name: { full: string; native: string | null };
    image: { large: string | null };
    gender: string | null;
    age: string | null;
  };
};

/** Personagens principais e secundários de uma obra (ignora figurantes). */
export async function getCharacters(mediaId: number, maxPages = 8): Promise<AniCharacterEdge[]> {
  const out: AniCharacterEdge[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = await query<{ Media: { characters: { pageInfo: { hasNextPage: boolean }; edges: AniCharacterEdge[] } } }>(
      `query ($id: Int, $page: Int) {
        Media(id: $id) {
          characters(page: $page, perPage: 25, sort: [ROLE, RELEVANCE, ID]) {
            pageInfo { hasNextPage }
            edges { role node { id name { full native } image { large } gender age } }
          }
        }
      }`,
      { id: mediaId, page },
    );
    const { edges, pageInfo } = data.Media.characters;
    const useful = edges.filter((e) => e.role !== "BACKGROUND");
    out.push(...useful);
    // ordenado por papel: quando chega nos figurantes, para
    if (!pageInfo.hasNextPage || useful.length < edges.length) break;
    await new Promise((r) => setTimeout(r, 700));
  }
  return out;
}
