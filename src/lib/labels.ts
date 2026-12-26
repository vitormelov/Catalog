export const STATUSES = ["CURRENT", "COMPLETED", "PAUSED", "DROPPED", "PLANNING"] as const;
export type Status = (typeof STATUSES)[number];

export function statusLabel(status: string, type: string): string {
  const anime = type === "ANIME";
  switch (status) {
    case "CURRENT":
      return anime ? "Assistindo" : "Lendo";
    case "COMPLETED":
      return "Completo";
    case "PAUSED":
      return "Pausado";
    case "DROPPED":
      return "Droppado";
    case "PLANNING":
      return anime ? "Quero assistir" : "Quero ler";
    default:
      return status;
  }
}

export const STATUS_COLORS: Record<string, string> = {
  CURRENT: "bg-royal text-white",
  COMPLETED: "bg-coal text-white",
  PAUSED: "bg-[#f6bd94] text-coal",
  DROPPED: "bg-brick text-white",
  PLANNING: "bg-card text-coal",
};

const FORMATS: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "TV curto",
  MOVIE: "Filme",
  SPECIAL: "Especial",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Clipe",
  MANGA: "Mangá",
  NOVEL: "Light novel",
  ONE_SHOT: "One-shot",
};

export function formatLabel(format: string | null): string {
  return format ? (FORMATS[format] ?? format) : "";
}

const GENRES: Record<string, string> = {
  Action: "Ação",
  Adventure: "Aventura",
  Comedy: "Comédia",
  Fantasy: "Fantasia",
  Horror: "Terror",
  "Mahou Shoujo": "Garota mágica",
  Music: "Música",
  Mystery: "Mistério",
  Psychological: "Psicológico",
  "Sci-Fi": "Ficção científica",
  "Slice of Life": "Cotidiano",
  Sports: "Esportes",
  Supernatural: "Sobrenatural",
  Thriller: "Suspense",
};

export const genreLabel = (g: string) => GENRES[g] ?? g;

const RELEASE: Record<string, string> = {
  FINISHED: "Finalizado",
  RELEASING: "Em lançamento",
  NOT_YET_RELEASED: "Não lançado",
  CANCELLED: "Cancelado",
  HIATUS: "Em hiato",
};

export function releaseLabel(s: string | null): string {
  return s ? (RELEASE[s] ?? s) : "";
}

/** Destaque só para as notas altas; o resto usa a cor de texto da superfície */
export function scoreColor(score: number | null | undefined): string {
  if (score == null) return "text-faint";
  return score >= 9 ? "text-accent" : "text-ink";
}

/** Texto claro ou escuro, o que ler melhor sobre a cor da capa */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140 ? "#221e34" : "#ffffff";
}

/** Sua escala para animes e mangás; a meia nota (ex.: 8,5) usa o nome da nota cheia */
export const SCORE_NAMES = ["Abominável", "Muito horrível", "Horrível", "Muito ruim", "Ruim", "Mediano", "Ok", "Bom", "Muito bom", "Excelente", "Obra-prima"] as const;
export const isMasterpiece = (score: number | null | undefined) => score === 10;
export const scoreName = (score: number) => SCORE_NAMES[Math.min(10, Math.max(0, Math.floor(score)))];
