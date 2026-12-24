"use client";

import { useMemo, useState } from "react";
import { byRank, isRanked, tierName, tierOrder } from "@/lib/tiers";

export type Placement = { id: number; tier: string | null; position: number };
/** Ponto de encaixe: ao lado de um item, ou no fim da linha */
export type Spot = { id: number; after: boolean } | null;

/** Tier e posição de personagens ou obras: muda na tela na hora, salva em segundo plano e permite desfazer */
export function useTiers<T extends Placement & { name: string }>(
  serverItems: T[],
  { save, plural, filtering, onError }: { save: (rows: Placement[]) => Promise<void>; plural: string; filtering: (items: T[]) => boolean; onError: (m: string) => void },
) {
  const [moves, setMoves] = useState<Record<number, Placement>>({});
  const [last, setLast] = useState<{ text: string; before: Placement[] } | null>(null);
  const items = useMemo(() => serverItems.map((c) => (moves[c.id] ? { ...c, ...moves[c.id] } : c)), [serverItems, moves]);

  const commit = async (rows: Placement[]) => {
    setMoves((m) => ({ ...m, ...Object.fromEntries(rows.map((r) => [r.id, r])) }));
    try {
      await save(rows);
    } catch {
      onError("Não deu para salvar a posição. Tente de novo.");
    }
  };

  /** Usa o tier inteiro, mesmo com filtro ligado */
  const place = (ids: number[], tier: string | null, spot: Spot = null) => {
    const moved = ids.map((id) => items.find((c) => c.id === id)!).filter(Boolean);
    // mantém a ordem da tela: por tier e posição; sem tier, a ordem em que a lista chegou
    if (isRanked(tier)) moved.sort((a, b) => tierOrder(a.tier) - tierOrder(b.tier) || a.position - b.position || items.indexOf(a) - items.indexOf(b));
    const row = items.filter((c) => c.tier === tier && !ids.includes(c.id)).sort(byRank);
    const at = spot ? row.findIndex((c) => c.id === spot.id) : -1;
    row.splice(at < 0 ? row.length : at + (spot!.after ? 1 : 0), 0, ...moved);
    const next: Placement[] = isRanked(tier) ? row.map((c, i) => ({ id: c.id, tier, position: i + 1 })) : moved.map((c) => ({ id: c.id, tier, position: 0 }));
    const now = new Map(items.map((c) => [c.id, c]));
    const changed = next.filter((n) => now.get(n.id)!.tier !== n.tier || now.get(n.id)!.position !== n.position);
    if (!changed.length) return;
    const what = moved.length === 1 ? moved[0].name : `${moved.length} ${plural}`;
    // com filtro, o número na tela é outro
    const pos = isRanked(tier) && moved.length === 1 && !filtering(items) ? `, posição ${row.indexOf(moved[0]) + 1}` : "";
    setLast({
      text: `${what}: ${isRanked(tier) ? "tier " : ""}${tierName(tier)}${pos}.`,
      before: changed.map((n) => ({ id: n.id, tier: now.get(n.id)!.tier, position: now.get(n.id)!.position })),
    });
    void commit(changed);
  };

  const toast = last && (
    <div role="status" className="paper fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-1/2 lg:bottom-4 z-30 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-4 border-2 border-coal px-4 py-2.5">
      <span>{last.text}</span>
      <button
        onClick={() => {
          setLast(null);
          void commit(last.before);
        }}
        className="font-bold text-accent underline"
      >
        Desfazer
      </button>
      <button onClick={() => setLast(null)} aria-label="Fechar aviso" className="text-xl leading-none text-faint hover:text-ink">×</button>
    </div>
  );

  return { items, place, toast };
}
