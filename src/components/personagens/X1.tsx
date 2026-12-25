"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { byRank } from "@/lib/tiers";
import { Portrait } from "./CharImage";
import { TIER_STYLE, type HubCharacter } from "./types";

type Props = {
  tier: string;
  /** Entre os novos, este batalha primeiro */
  firstId?: number;
  /** O tier inteiro, sem filtros */
  fighters: HubCharacter[];
  /** Ordem do melhor para o pior; os `placed` primeiros já acharam o lugar */
  onOrder: (ids: number[], placed: number) => void;
  onClose: () => void;
};

/**
 * Ordenação por inserção com busca binária: nenhum par se repete e só quem é novo no tier batalha.
 * `order` até `i` já está em ordem; order[i] é o desafiante, com lugar entre `lo` e `hi`, contra order[rival].
 * As lutas não são salvas, só a ordem que sai delas e quem já tem lugar.
 */
type Step = { order: number[]; i: number; lo: number; hi: number; rival: number };
type Result = "win" | "lose" | "tie";

/** Num tier quase todo novo, começa pelo último já ordenado: se a ordem atual estiver certa, basta uma luta por personagem */
const begin = (order: number[], i: number): Step => ({ order, i, lo: 0, hi: i, rival: order.length - i > i ? i - 1 : i >> 1 });

function fight(s: Step, r: Result): Step {
  // empate: fica logo abaixo do rival
  const lo = r === "win" ? s.lo : s.rival + 1;
  const hi = r === "win" ? s.rival : r === "tie" ? s.rival + 1 : s.hi;
  if (lo < hi) return { ...s, lo, hi, rival: (lo + hi) >> 1 };
  const order = [...s.order];
  order.splice(lo, 0, ...order.splice(s.i, 1));
  return begin(order, s.i + 1);
}

// ao parar no meio de um personagem, este navegador lembra a luta exata, para não repetir as que ele já fez
const KEY = "x1";
const pause = (tier: string, s: Step) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ tier, ...s }));
  } catch {
    // sem armazenamento, só este personagem recomeça
  }
};
function resume(tier: string, from: Step): Step {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const same = p?.tier === tier && p.i === from.i && p.order.length === from.order.length && from.order.every((id, n) => p.order[n] === id);
    const valid = same && 0 <= p.lo && p.lo <= p.rival && p.rival < p.hi && p.hi <= p.i;
    return valid ? { ...from, lo: p.lo, hi: p.hi, rival: p.rival } : from;
  } catch {
    return from;
  }
}

function firstStep(fighters: HubCharacter[], firstId?: number): Step {
  const sorted = [...fighters].sort(byRank);
  const known = sorted.filter((c) => c.placed);
  const fresh = sorted.filter((c) => !c.placed).sort((a, b) => Number(b.id === firstId) - Number(a.id === firstId));
  return begin([...known, ...fresh].map((c) => c.id), Math.max(1, known.length));
}

export function X1({ tier, firstId, fighters, onOrder, onClose }: Props) {
  const [history, setHistory] = useState<Step[]>(() => [resume(tier, firstStep(fighters, firstId))]);
  const s = history[history.length - 1];
  const total = s.order.length;
  const done = s.i >= total;
  const byId = new Map(fighters.map((c) => [c.id, c]));
  const challenger = done ? undefined : byId.get(s.order[s.i]);
  const rival = done ? undefined : byId.get(s.order[s.rival]);
  // no pior caso, sobra o lado maior a cada luta
  const left = 1 + Math.ceil(Math.log2(Math.max(s.rival - s.lo, s.hi - s.rival - 1) + 1));

  const go = (next: Step, steps: Step[]) => {
    setHistory(steps);
    pause(tier, next);
    if (next.i !== s.i) onOrder(next.order, next.i);
  };
  const choose = (r: Result) => {
    if (done) return;
    const next = fight(s, r);
    go(next, [...history, next]);
  };
  const back = () => history.length > 1 && go(history[history.length - 2], history.slice(0, -1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") choose("win");
      else if (e.key === "ArrowRight") choose("lose");
      else if (e.key === "ArrowDown") choose("tie");
      else if (e.key === "Backspace") back();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section aria-label={`x1 do tier ${tier}`} className="screen border-[10px] border-coal max-md:-mx-4 max-md:border-x-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
        <h2 className="font-display flex items-center gap-3 text-2xl">
          x1 <span className={`px-2.5 py-0.5 text-xl ${TIER_STYLE[tier]}`}>{tier}</span>
        </h2>
        {!done && (
          <p className="text-sm text-soft max-sm:order-1 max-sm:w-full">
            {total - s.i === 1 ? "Falta 1 personagem" : `Faltam ${total - s.i} personagens`}, {left === 1 ? "1 luta" : `até ${left} lutas`} para este
          </p>
        )}
        <button onClick={onClose} className="ml-auto border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:border-ink">
          {done ? "Fechar" : "Parar aqui"}
        </button>
      </div>
      <div className="h-1.5 bg-hole">
        <div className="h-full bg-sun transition-[width]" style={{ width: `${(s.i / total) * 100}%` }} />
      </div>

      {challenger && rival ? (
        <>
          <p className="px-4 pt-4 text-center text-lg font-semibold">Quem fica na frente?</p>
          <div className="tone relative mt-3 grid grid-cols-2 gap-3 px-3 py-5 sm:gap-14 sm:px-10">
            <Fighter key={`c${challenger.id}`} c={challenger} onPick={() => choose("win")} />
            <Fighter key={`r${rival.id}`} c={rival} onPick={() => choose("lose")} />
            <span aria-hidden className="font-display pointer-events-none absolute left-1/2 top-[110px] -translate-x-1/2 bg-sun px-2 py-1 text-xl text-coal sm:top-[190px] sm:text-3xl">VS</span>
          </div>
          <div className="flex flex-wrap justify-center gap-2 px-4 py-4">
            <button disabled={history.length < 2} onClick={back} className="border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-ink disabled:opacity-40">Voltar uma luta</button>
            <button onClick={() => choose("tie")} className="border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-ink">Tanto faz</button>
          </div>
          <p className="px-4 pb-4 text-center text-sm text-soft">
            A posição é salva a cada personagem. Você pode parar e continuar depois.
            <span className="pointer-coarse:hidden"> Teclado: ← → escolhem, ↓ tanto faz.</span>
          </p>
        </>
      ) : (
        <div className="px-4 py-6">
          <p className="text-center text-lg font-semibold">Tier {tier} em ordem</p>
          <p className="mt-1 text-center text-sm text-soft">Quando alguém novo entrar neste tier, só ele batalha.</p>
          <ol className="mt-5 flex flex-wrap justify-center gap-2">
            {s.order.map((id, i) => {
              const c = byId.get(id);
              return c ? (
                <li key={id} title={c.name} className="relative aspect-[3/4] w-[60px] overflow-hidden border border-line">
                  <Portrait c={c} />
                  <span className="absolute left-0 top-0 bg-coal px-1 text-[13px] font-bold text-white">{i + 1}</span>
                </li>
              ) : null;
            })}
          </ol>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {history.length > 1 && <button onClick={back} className="px-3 py-2 text-sm text-soft underline">Voltar uma luta</button>}
            <button onClick={() => setHistory([begin(s.order, 1)])} className="px-3 py-2 text-sm text-soft underline">Refazer o tier do zero</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Fighter({ c, onPick }: { c: HubCharacter; onPick: () => void }) {
  return (
    <button onClick={onPick} aria-label={`${c.name} fica na frente`} className="anim-model group flex min-w-0 flex-col items-center text-center">
      <span className={`flex h-[230px] w-full items-center justify-center sm:h-[380px] ${c.customImage ? "" : "max-w-[290px]"}`}>
        {c.customImage ? (
          <img src={c.customImage} alt="" draggable={false} className="h-full max-w-full object-contain" />
        ) : (
          <span className="block aspect-[29/40] max-h-full w-full overflow-hidden border-4 border-white bg-hole group-hover:border-sun">
            <Portrait c={c} />
          </span>
        )}
      </span>
      <span className="font-display mt-3 text-xl text-accent [overflow-wrap:anywhere] group-hover:underline sm:text-3xl">{c.name}</span>
      <span className="mt-1 line-clamp-2 text-sm text-soft">{[...new Set(c.obras.map((o) => o.title))].join(", ")}</span>
    </button>
  );
}
