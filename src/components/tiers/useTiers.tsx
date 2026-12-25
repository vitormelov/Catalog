"use client";

import { useMemo, useState } from "react";
import { byRank, isRanked, tierName, tierOrder } from "@/lib/tiers";

/** `placed` (só personagens): já achou o lugar no x1 deste tier */
export type Placement = { id: number; tier: string | null; position: number; placed?: boolean };
/** Ponto de encaixe: ao lado de um item, ou no fim da linha */
export type Spot = { id: number; after: boolean } | null;

/** Tier e posição de personagens ou obras: muda na tela na hora, salva em segundo plano e permite desfazer */
export function useTiers<T extends Placement & { name: string }>(
  serverItems: T[],
  { save, plural, filtering, onError, onDuel }: { save: (rows: Placement[]) => Promise<void>; plural: string; filtering: (items: T[]) => boolean; onError: (m: string) => void; /** abre o x1 para achar a posição de quem acabou de entrar num tier */ onDuel?: (id: number, tier: string) => void },
) {
  const [moves, setMoves] = useState<Record<number, Placement>>({});
  const [last, setLast] = useState<{ text: string; before: Placement[]; duel?: { id: number; tier: string } } | null>(null);
  const items = useMemo(() => serverItems.map((c) => (moves[c.id] ? { ...c, ...moves[c.id] } : c)), [serverItems, moves]);

  const commit = async (rows: Placement[]) => {
    setMoves((m) => ({ ...m, ...Object.fromEntries(rows.map((r) => [r.id, { ...m[r.id], ...r }])) }));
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
    // num tier novo, a posição do x1 antigo não vale mais
    for (const n of changed) if (now.get(n.id)!.placed && now.get(n.id)!.tier !== n.tier) n.placed = false;
    const what = moved.length === 1 ? moved[0].name : `${moved.length} ${plural}`;
    // com filtro, o número na tela é outro
    const pos = isRanked(tier) && moved.length === 1 && !filtering(items) ? `, posição ${row.indexOf(moved[0]) + 1}` : "";
    setLast({
      duel: onDuel && tier && isRanked(tier) && !spot && moved.length === 1 && row.length > 1 && moved[0].tier !== tier ? { id: moved[0].id, tier } : undefined,
      text: `${what}: ${isRanked(tier) ? "tier " : ""}${tierName(tier)}${pos}.`,
      before: changed.map((n) => ({ id: n.id, tier: now.get(n.id)!.tier, position: now.get(n.id)!.position, placed: now.get(n.id)!.placed })),
    });
    void commit(changed);
  };

  /** Salva a ordem de um tier inteiro (ids do melhor para o pior), sem aviso. Os `placed` primeiros já acharam o lugar no x1 */
  const arrange = (ids: number[], tier: string, placed: number) => {
    const now = new Map(items.map((c) => [c.id, c]));
    const changed = ids.map((id, i) => ({ id, tier, position: i + 1, placed: i < placed })).filter((n) => now.has(n.id) && (now.get(n.id)!.position !== n.position || !!now.get(n.id)!.placed !== n.placed));
    if (changed.length) void commit(changed);
  };

  const toast = last && (
    <div role="status" className="paper fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-1/2 lg:bottom-4 z-30 flex w-max max-w-[92vw] -translate-x-1/2 flex-wrap items-center gap-x-4 gap-y-1 border-2 border-coal px-4 py-2.5">
      <span>{last.text}</span>
      {last.duel && (
        <button
          onClick={() => {
            const { id, tier } = last.duel!;
            setLast(null);
            onDuel!(id, tier);
          }}
          className="font-bold text-accent underline"
        >
          Achar posição no x1
        </button>
      )}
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

  return { items, place, arrange, toast };
}
