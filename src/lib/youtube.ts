/** Extrai o id de um link do YouTube (watch, youtu.be, shorts, embed) ou aceita o id puro. */
export function youtubeId(input: string): string | null {
  const t = input.trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  const m = t.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** Tempo do link (?t=754 ou t=12m34s) -> "12:34" */
export function youtubeTime(input: string): string | null {
  const m = input.match(/[?&]t=(\d+h)?(\d+m)?(\d+)s?/);
  if (!m) return null;
  const total = (parseInt(m[1] ?? "0") || 0) * 3600 + (parseInt(m[2] ?? "0") || 0) * 60 + parseInt(m[3]);
  return secondsToStamp(total);
}

export function secondsToStamp(total: number) {
  const h = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return h ? `${h}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`;
}

/** "12:34" ou "1:02:03" -> segundos */
export function stampToSeconds(stamp: string | null | undefined): number | null {
  if (!stamp) return null;
  const parts = stamp.split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return null;
  return parts.reduce((s, n) => s * 60 + n, 0);
}

export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
