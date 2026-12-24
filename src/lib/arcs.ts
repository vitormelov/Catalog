export type EpScore = { number: number; score: number | null };
export type ArcLike = { id: number; name: string; start: number; end: number; score: number | null };

export function arcStats(arc: { start: number; end: number }, eps: EpScore[]) {
  const inRange = eps.filter((e) => e.number >= arc.start && e.number <= arc.end);
  const rated = inRange.filter((e) => e.score != null);
  const avg = rated.length ? rated.reduce((s, e) => s + (e.score ?? 0), 0) / rated.length : null;
  return { avg, rated: rated.length, total: arc.end - arc.start + 1 };
}

/** Nota final do arco: a sua, se der; senão a média dos episódios. */
export function arcFinal(own: number | null, avg: number | null) {
  return own ?? avg;
}
