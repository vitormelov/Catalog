import Link from "next/link";
import { Suspense } from "react";
import { CharacterHub } from "@/components/personagens/CharacterHub";
import { Tabs } from "@/components/Tabs";
import { WorksTiers } from "@/components/WorksTiers";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadCharacters, loadEntries, rankable, toWork } from "@/lib/library";

type SP = Promise<{ ver?: string; modo?: string }>;

const VIEWS = [
  ["animes", "Animes"],
  ["mangas", "Mangás"],
  ["personagens", "Personagens"],
] as const;
const MODES = [
  ["tier", "Tier list"],
  ["ranking", "Ranking"],
] as const;

/** O único lugar com tier list e ranking. Animes e mangás nunca se misturam */
export default function RankingsPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl">Rankings</h1>
      <Suspense fallback={<div className="h-64 animate-pulse bg-hole" />}>
        <Rankings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Rankings({ searchParams }: { searchParams: SP }) {
  const { ver, modo } = await searchParams;
  const { id: userId } = await requireUser();
  const view = VIEWS.find(([v]) => v === ver)?.[0] ?? "animes";
  const mode: Mode = modo === "ranking" ? "ranking" : "tier";
  const href = (v: string, m: Mode) => {
    const p = new URLSearchParams();
    if (v !== "animes") p.set("ver", v);
    if (m === "ranking") p.set("modo", m);
    return p.size ? `/rankings?${p}` : "/rankings";
  };

  return (
    <div className="space-y-6">
      <Tabs tabs={VIEWS.map(([v, label]) => ({ href: href(v, mode), label, on: v === view }))} />
      <div className="flex">
        {MODES.map(([m, label]) => (
          <Link key={m} href={href(view, m)} aria-current={m === mode ? "page" : undefined} className={`chip ${m === mode ? "chip-on" : ""}`}>{label}</Link>
        ))}
      </div>
      {view === "personagens" ? <Characters userId={userId} mode={mode} /> : <Works userId={userId} mode={mode} type={view === "mangas" ? "MANGA" : "ANIME"} />}
    </div>
  );
}

type Mode = "ranking" | "tier";

async function Works({ userId, mode, type }: { userId: number; mode: Mode; type: string }) {
  const works = rankable(await loadEntries(userId)).map(toWork).filter((w) => w.type === type).sort((a, b) => a.id - b.id);
  // ao mudar uma nota, começa de novo com as posições do servidor. A ordem precisa ser fixa: o banco devolve as
  // linhas em outra ordem depois de salvar, e isso fechava o x1 no meio
  return <WorksTiers key={works.map((w) => `${w.id}:${w.score}`).join()} mode={mode} works={works} />;
}

async function Characters({ userId, mode }: { userId: number; mode: Mode }) {
  const [characters, pendingObras] = await Promise.all([
    loadCharacters(userId),
    db.media.count({ where: { charactersSyncedAt: null, entries: { some: { userId } } } }),
  ]);
  return <CharacterHub characters={characters} pendingObras={pendingObras} mode={mode} />;
}
