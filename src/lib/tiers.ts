/** Tiers de personagens e obras, do melhor para o pior. LIXO = personagem sem importância: some da seleção, do ranking e das listas */
export const RANKED_TIERS = ["S", "A", "B", "C", "D"] as const;
export const TRASH = "LIXO";
export const TIERS: readonly string[] = [...RANKED_TIERS, TRASH];

/** Animes e mangás: o tier sai da nota */
export const WORK_TIERS = ["S", "A", "B", "C", "D", "E", "F"] as const;
export const scoreTier = (score: number | null) =>
  score == null ? null : score >= 10 ? "S" : score >= 9 ? "A" : score >= 8 ? "B" : score >= 7 ? "C" : score >= 6 ? "D" : score >= 5 ? "E" : "F";

export const tierName = (t: string | null) => (t == null ? "Sem tier" : t === TRASH ? "Lixo" : t);
/** Posição para ordenar; sem tier fica depois de todos, e o lixo no fim */
export const tierOrder = (t: string | null) => (t == null ? WORK_TIERS.length : t === TRASH ? WORK_TIERS.length + 1 : (WORK_TIERS as readonly string[]).indexOf(t));
export const isRanked = (t: string | null) => t != null && t !== TRASH;

type Placed = { id: number; tier: string | null; position: number; score?: number | null };
/** Tier primeiro, depois a nota (só obras têm) e a posição que você deu; quem ainda não tem posição (0) vem por último */
export const byRank = (a: Placed, b: Placed) =>
  tierOrder(a.tier) - tierOrder(b.tier) || (b.score ?? 0) - (a.score ?? 0) || (a.position || 1e9) - (b.position || 1e9) || a.id - b.id;

/** Quantos ainda precisam do x1. O primeiro de cada nota não tem com quem comparar */
export function toFight(row: { placed?: boolean; score?: number | null }[]) {
  const seen = new Set(row.filter((c) => c.placed).map((c) => c.score ?? 0));
  let n = 0;
  for (const c of row) {
    if (c.placed) continue;
    if (seen.has(c.score ?? 0)) n++;
    seen.add(c.score ?? 0);
  }
  return n;
}
