/** Tiers de personagens e obras, do melhor para o pior. LIXO = personagem sem importância: some da seleção, do ranking e das listas */
export const RANKED_TIERS = ["S", "A", "B", "C", "D"] as const;
export const TRASH = "LIXO";
export const TIERS: readonly string[] = [...RANKED_TIERS, TRASH];

export const tierName = (t: string | null) => (t == null ? "Sem tier" : t === TRASH ? "Lixo" : t);
/** Posição para ordenar; sem tier fica depois de D */
export const tierOrder = (t: string | null) => (t == null ? RANKED_TIERS.length : TIERS.indexOf(t) + (t === TRASH ? 1 : 0));
export const isRanked = (t: string | null) => t != null && t !== TRASH;

type Placed = { id: number; tier: string | null; position: number };
/** Tier primeiro, depois a posição que você deu dentro dele */
export const byRank = (a: Placed, b: Placed) => tierOrder(a.tier) - tierOrder(b.tier) || a.position - b.position || a.id - b.id;
