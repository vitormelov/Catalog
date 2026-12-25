"use client";

import { useState, type DragEvent } from "react";
import { byRank, isRanked, RANKED_TIERS, tierName, TRASH } from "@/lib/tiers";
import { Portrait } from "../personagens/CharImage";
import { TIER_STYLE } from "../personagens/types";
import { StarScore } from "../StarScore";
import type { Placement, Spot } from "./useTiers";

type Item = Placement & { name: string; image: string | null; gold?: boolean };
/** `trash`: mostra a linha Lixo (só personagens têm). `large`: capas maiores, com o título inteiro */
type Props = { items: Item[]; trash?: "hidden" | "shown"; large?: boolean; onPlace: (ids: number[], tier: string | null, spot: Spot) => void; /** x1 de quem é novo no tier; com id, ele vai primeiro */ onDuel?: (tier: string, id?: number) => void };

export function TierBoard({ items, trash, large, onPlace, onDuel }: Props) {
  const showTrash = trash === "shown";
  const rows = [...RANKED_TIERS, null, ...(trash ? [TRASH] : [])];
  const [dragId, setDragId] = useState<number | null>(null);
  const [over, setOver] = useState<{ row: string; spot: Spot } | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const selected = picked.filter((id) => items.some((c) => c.id === id && (showTrash || c.tier !== TRASH)));
  const untiered = items.filter((c) => c.tier == null);

  const rowOf = (tier: string | null) => {
    const list = items.filter((c) => c.tier === tier);
    return isRanked(tier) ? list.sort(byRank) : list;
  };

  const drop = (tier: string | null, spot: Spot) => {
    // arrastar um dos marcados leva todos os marcados junto
    const ids = dragId != null && !selected.includes(dragId) ? [dragId] : selected;
    if (ids.length && !(spot && ids.includes(spot.id))) onPlace(ids, tier, spot);
    setDragId(null);
    setPicked([]);
    setOver(null);
  };

  const spotAt = (e: DragEvent, id: number): Spot => {
    const r = e.currentTarget.getBoundingClientRect();
    return { id, after: e.clientX > r.left + r.width / 2 };
  };

  // com um só marcado, setas mudam a posição (celular e teclado não arrastam)
  const one = selected.length === 1 ? items.find((c) => c.id === selected[0]) : undefined;
  const oneRow = one && isRanked(one.tier) ? rowOf(one.tier) : [];
  const at = oneRow.findIndex((c) => c.id === one?.id);
  const step = (by: -1 | 1) => one && onPlace([one.id], one.tier, { id: oneRow[at + by].id, after: by === 1 });

  return (
    <div className={`space-y-2 ${selected.length ? "max-lg:pb-24" : ""}`}>
      <div className={`flex min-h-11 flex-wrap items-center gap-x-2 gap-y-2 text-sm text-soft sm:gap-x-4 ${selected.length ? "z-10 bg-night px-3 py-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(60px+env(safe-area-inset-bottom))] max-lg:border-t-2 max-lg:border-line lg:sticky lg:top-[68px]" : ""}`}>
        {selected.length ? (
          <>
            <span className="truncate font-semibold text-ink max-lg:min-w-0 max-lg:flex-1">{one ? one.name : `${selected.length} marcados`}</span>
            {onDuel && one?.tier && !one.placed && oneRow.length > 1 && (
              <button
                onClick={() => {
                  setPicked([]);
                  onDuel(one.tier!, one.id);
                }}
                aria-label="Achar posição no x1"
                className="btn px-3 py-1.5"
              >
                <span className="max-sm:hidden">Achar posição no </span>x1
              </button>
            )}
            {oneRow.length > 1 && (
              <span className="flex gap-1">
                <button disabled={at === 0} onClick={() => step(-1)} aria-label="Melhor" className="border border-line px-3 py-1.5 text-ink hover:border-ink disabled:opacity-40">←<span className="max-sm:hidden"> Melhor</span></button>
                <button disabled={at === oneRow.length - 1} onClick={() => step(1)} aria-label="Pior" className="border border-line px-3 py-1.5 text-ink hover:border-ink disabled:opacity-40"><span className="max-sm:hidden">Pior </span>→</button>
              </span>
            )}
            <span className="max-lg:hidden">Clique numa linha para mover.</span>
            <span className="flex gap-1.5 max-lg:order-1 max-lg:w-full lg:hidden">
              {rows.map((t) => (
                <button
                  key={t ?? "none"}
                  onClick={() => drop(t, null)}
                  aria-label={`Mover para ${tierName(t)}`}
                  className={`h-11 flex-1 font-bold ${t ? TIER_STYLE[t] : "bg-coal text-white"} ${isRanked(t) ? "text-lg" : "text-[13px] leading-tight"}`}
                >
                  {tierName(t)}
                </button>
              ))}
            </span>
            <button onClick={() => setPicked([])} className="ml-auto underline">Desmarcar</button>
          </>
        ) : (
          <><span className="lg:hidden">Toque para marcar um ou mais e escolha o tier na barra que aparece embaixo. O da esquerda é o melhor.{onDuel && " O x1 ajuda a pôr um tier em ordem."}</span>
          <span className="max-lg:hidden">Arraste para escolher o tier e a posição: o da esquerda é o melhor. Também dá para marcar vários e clicar na linha.{onDuel && " O x1 ajuda a pôr um tier em ordem."}</span></>
        )}
        {trash && untiered.length > 0 && !selected.length && (
          <button onClick={() => onPlace(untiered.map((c) => c.id), TRASH, null)} className="ml-auto border border-line px-3 py-1.5 text-ink hover:border-ink">
            Jogar os {untiered.length} sem tier no lixo
          </button>
        )}
      </div>
      {rows.map((tier) => {
        const key = tier ?? "none";
        const list = rowOf(tier);
        const ranked = isRanked(tier);
        const fresh = list.filter((c) => !c.placed).length; // ainda não passaram pelo x1
        const hidden = tier === TRASH && !showTrash; // a linha fica, para receber personagens
        return (
          <div
            key={key}
            onDragOver={(e) => {
              e.preventDefault();
              setOver({ row: key, spot: null });
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              drop(tier, null);
            }}
            onClick={() => selected.length && drop(tier, null)}
            className={`flex min-h-[92px] overflow-hidden border ${over?.row === key ? "border-accent" : "border-line"} ${selected.length ? "cursor-pointer hover:border-accent" : ""}`}
          >
            <div className="flex w-20 shrink-0 flex-col max-sm:w-12">
            <button
              aria-label={`Mover marcados para ${tierName(tier)}`}
              className={`font-display flex flex-1 flex-col items-center justify-center ${tier ? TIER_STYLE[tier] : "bg-coal text-white"} ${ranked ? "text-4xl max-sm:text-3xl" : "text-base max-sm:text-[13px]"}`}
            >
              {tierName(tier)}
              {!ranked && <span className="font-sans text-sm">{list.length}</span>}
            </button>
            {onDuel && tier && ranked && list.length > 1 && !selected.length && (
              <button onClick={() => onDuel(tier)} aria-label={`x1 do tier ${tier}, ${fresh ? `${fresh} para posicionar` : "tudo em ordem"}`} title={fresh ? `${fresh} para posicionar` : "Tudo em ordem"} className="bg-coal py-1 text-sm font-bold text-white hover:bg-white hover:text-coal">
                x1{fresh === 0 ? " ✓" : fresh < list.length ? ` +${fresh}` : ""}
              </button>
            )}
            </div>
            <div className="paper flex flex-1 flex-wrap content-start p-1">
              {hidden && list.length > 0 && <p className="self-center px-3 text-sm text-soft">Escondidos. Ligue “Mostrar lixo” para ver.</p>}
              {!hidden && list.map((c, i) => {
                const on = selected.includes(c.id);
                const mark = ranked && over?.row === key && over.spot?.id === c.id && dragId !== c.id ? over.spot : null;
                return (
                  <div
                    key={c.id}
                    className="relative p-1"
                    onDragOver={(e) => {
                      if (!ranked) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setOver({ row: key, spot: spotAt(e, c.id) });
                    }}
                    onDrop={(e) => {
                      if (!ranked) return;
                      e.preventDefault();
                      e.stopPropagation();
                      drop(tier, spotAt(e, c.id));
                    }}
                  >
                    {mark && <span className={`absolute inset-y-1 z-10 w-1 bg-accent ${mark.after ? "-right-0.5" : "-left-0.5"}`} />}
                    <button
                      draggable
                      aria-pressed={on}
                      aria-label={ranked ? `${c.name}, ${i + 1} do tier ${tier}` : c.name}
                      onDragStart={() => setDragId(c.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setOver(null);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPicked((p) => (p.includes(c.id) ? p.filter((id) => id !== c.id) : [...p, c.id]));
                      }}
                      title={c.name}
                      className={`relative block ${large ? "aspect-[7/10] w-[84px]" : "aspect-[3/4] w-[60px]"} cursor-grab overflow-hidden border ${on ? "border-accent outline-4 outline-accent" : c.gold ? "border-[#ffd45c] outline-3 outline-[#ffd45c]" : "border-line"} ${dragId === c.id ? "opacity-40" : ""}`}
                    >
                      <Portrait c={c} className={tier === TRASH && !on ? "opacity-60 grayscale" : ""} />
                      {c.gold && <StarScore size={26} className="absolute right-0.5 top-0.5" />}
                      {ranked && <span className="absolute left-0 top-0 bg-coal px-1 text-[13px] font-bold text-white">{i + 1}</span>}
                      <span className="absolute inset-x-0 bottom-0 truncate bg-mark px-0.5 text-center text-[13px] text-soft">{large ? c.name : c.name.split(" ")[0]}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
