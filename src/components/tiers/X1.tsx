"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { byRank, toFight } from "@/lib/tiers";
import { Portrait } from "../personagens/CharImage";
import { TIER_STYLE } from "../personagens/types";
import type { Placement } from "./useTiers";

/** `score`: só obras têm, e só notas iguais se enfrentam */
export type Fighter = Placement & { name: string; image: string | null; customImage?: string | null; subtitle: string; score?: number | null };

const WORDS = {
  personagem: { many: "personagens", ask: "Quem fica na frente?", next: "Quando alguém novo entrar neste tier, só ele batalha.", each: "a cada personagem" },
  obra: { many: "obras", ask: "Qual fica na frente?", next: "Quando outra obra receber uma dessas notas, só ela batalha.", each: "a cada obra" },
};

type Props = {
  kind: keyof typeof WORDS;
  tier: string;
  /** Entre os novos, este batalha primeiro */
  firstId?: number;
  /** O tier inteiro, sem filtros */
  fighters: Fighter[];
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

type ScoreOf = (id: number) => number;

/** Próximo desafiante a partir de `i`. Ele só enfrenta quem tem a mesma nota; quem não tem empate entra direto no lugar */
function begin(start: number[], i: number, scoreOf: ScoreOf): Step {
  const order = [...start];
  for (; i < order.length; i++) {
    const mine = scoreOf(order[i]);
    const lo = order.slice(0, i).filter((id) => scoreOf(id) > mine).length;
    const hi = order.slice(0, i).filter((id) => scoreOf(id) >= mine).length;
    // num tier quase todo novo, começa pelo último já ordenado: se a ordem atual estiver certa, basta uma luta para cada
    if (lo < hi) return { order, i, lo, hi, rival: order.length - i > i ? hi - 1 : (lo + hi) >> 1 };
    order.splice(lo, 0, ...order.splice(i, 1));
  }
  return { order, i, lo: 0, hi: 0, rival: 0 };
}

function fight(s: Step, r: Result, scoreOf: ScoreOf): Step {
  // empate: fica logo abaixo do rival
  const lo = r === "win" ? s.lo : s.rival + 1;
  const hi = r === "win" ? s.rival : r === "tie" ? s.rival + 1 : s.hi;
  if (lo < hi) return { ...s, lo, hi, rival: (lo + hi) >> 1 };
  const order = [...s.order];
  order.splice(lo, 0, ...order.splice(s.i, 1));
  return begin(order, s.i + 1, scoreOf);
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
    const valid = same && from.lo <= p.lo && p.lo <= p.rival && p.rival < p.hi && p.hi <= from.hi;
    return valid ? { ...from, lo: p.lo, hi: p.hi, rival: p.rival } : from;
  } catch {
    return from;
  }
}

function firstStep(fighters: Fighter[], scoreOf: ScoreOf, firstId?: number): Step {
  const sorted = [...fighters].sort(byRank);
  const known = sorted.filter((c) => c.placed);
  const fresh = sorted.filter((c) => !c.placed).sort((a, b) => Number(b.id === firstId) - Number(a.id === firstId));
  return begin([...known, ...fresh].map((c) => c.id), known.length, scoreOf);
}

export function X1({ kind, tier, firstId, fighters, onOrder, onClose }: Props) {
  const words = WORDS[kind];
  const byId = new Map(fighters.map((c) => [c.id, c]));
  const scoreOf = (id: number) => byId.get(id)?.score ?? 0;
  const slot = `${kind}:${tier}`;
  const [history, setHistory] = useState<Step[]>(() => [resume(slot, firstStep(fighters, scoreOf, firstId))]);
  const s = history[history.length - 1];
  const total = s.order.length;
  const done = s.i >= total;
  const waiting = toFight(s.order.map((id, n) => ({ placed: n < s.i, score: scoreOf(id) })));
  const challenger = done ? undefined : byId.get(s.order[s.i]);
  const rival = done ? undefined : byId.get(s.order[s.rival]);
  // no pior caso, sobra o lado maior a cada luta
  const left = 1 + Math.ceil(Math.log2(Math.max(s.rival - s.lo, s.hi - s.rival - 1) + 1));

  const go = (next: Step, steps: Step[]) => {
    setHistory(steps);
    pause(slot, next);
    if (next.i !== s.i) onOrder(next.order, next.i);
  };
  const choose = (r: Result) => {
    if (done) return;
    const next = fight(s, r, scoreOf);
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
            {waiting === 1 ? `Falta 1 ${kind}` : `Faltam ${waiting} ${words.many}`}, {left === 1 ? "1 luta" : `até ${left} lutas`} nesta vez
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
          <p className="px-4 pt-4 text-center text-lg font-semibold">{words.ask}</p>
          <div className="tone relative mt-3 grid grid-cols-2 gap-3 px-3 py-5 sm:gap-14 sm:px-10">
            <Card key={`c${challenger.id}`} c={challenger} onPick={() => choose("win")} />
            <Card key={`r${rival.id}`} c={rival} onPick={() => choose("lose")} />
            <span aria-hidden className="font-display pointer-events-none absolute left-1/2 top-[110px] -translate-x-1/2 bg-sun px-2 py-1 text-xl text-coal sm:top-[190px] sm:text-3xl">VS</span>
          </div>
          <div className="flex flex-wrap justify-center gap-2 px-4 py-4">
            <button disabled={history.length < 2} onClick={back} className="border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-ink disabled:opacity-40">Voltar uma luta</button>
            <button onClick={() => choose("tie")} className="border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-ink">Tanto faz</button>
          </div>
          <p className="px-4 pb-4 text-center text-sm text-soft">
            A posição é salva {words.each}. Você pode parar e continuar depois.
            <span className="pointer-coarse:hidden"> Teclado: ← → escolhem, ↓ tanto faz.</span>
          </p>
        </>
      ) : (
        <div className="px-4 py-6">
          <p className="text-center text-lg font-semibold">Tier {tier} em ordem</p>
          <p className="mt-1 text-center text-sm text-soft">{words.next}</p>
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
            <button onClick={() => setHistory([begin(s.order, 0, scoreOf)])} className="px-3 py-2 text-sm text-soft underline">Refazer o tier do zero</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Card({ c, onPick }: { c: Fighter; onPick: () => void }) {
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
      <span className="mt-1 line-clamp-2 text-sm text-soft">{c.subtitle}</span>
    </button>
  );
}
