import Link from "next/link";
import { Suspense } from "react";
import { CharacterHub } from "@/components/personagens/CharacterHub";
import { Tabs } from "@/components/Tabs";
import { WorksTiers } from "@/components/WorksTiers";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadCharacters, loadEntries, rankable, toWork } from "@/lib/library";

type SP = Promise<{ ver?: string; modo?: string; tipo?: string }>;

const TYPES = [
  [undefined, "Tudo"],
  ["ANIME", "Animes"],
  ["MANGA", "Mangás"],
] as const;

/** O único lugar com ranking e tier list, de obras e de personagens */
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
  const { ver, modo, tipo } = await searchParams;
  const { id: userId } = await requireUser();
  const characters = ver === "personagens";
  const mode = modo === "tier" ? "tier" : "ranking";
  const type = tipo === "ANIME" || tipo === "MANGA" ? tipo : undefined;

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const all = { ver: characters ? "personagens" : undefined, modo: mode === "tier" ? "tier" : undefined, tipo: type, ...patch };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    return p.size ? `/rankings?${p}` : "/rankings";
  };
  const chip = (to: string, label: string, on: boolean) => (
    <Link key={label} href={to} aria-current={on ? "page" : undefined} className={`chip ${on ? "chip-on" : ""}`}>{label}</Link>
  );

  return (
    <div className="space-y-6">
      <Tabs
        tabs={[
          { href: href({ ver: undefined }), label: "Animes e mangás", on: !characters },
          { href: href({ ver: "personagens", tipo: undefined }), label: "Personagens", on: characters },
        ]}
      />
      <div className="flex flex-wrap items-center gap-x-8">
        <div className="flex">
          {chip(href({ modo: undefined }), "Ranking", mode === "ranking")}
          {chip(href({ modo: "tier" }), "Tier list", mode === "tier")}
        </div>
        {!characters && <div className="flex sm:ml-auto">{TYPES.map(([t, label]) => chip(href({ tipo: t }), label, type === t))}</div>}
      </div>
      {characters ? <Characters userId={userId} mode={mode} /> : <Works userId={userId} mode={mode} type={type} />}
    </div>
  );
}

type Mode = "ranking" | "tier";

async function Works({ userId, mode, type }: { userId: number; mode: Mode; type?: string }) {
  const works = rankable(await loadEntries(userId)).map(toWork);
  // ao mudar uma nota, começa de novo com as posições do servidor
  return <WorksTiers key={works.map((w) => `${w.id}:${w.score}`).join()} mode={mode} works={works} visible={works.filter((w) => !type || w.type === type).map((w) => w.id)} />;
}

async function Characters({ userId, mode }: { userId: number; mode: Mode }) {
  const [characters, pendingObras] = await Promise.all([
    loadCharacters(userId),
    db.media.count({ where: { charactersSyncedAt: null, entries: { some: { userId } } } }),
  ]);
  return <CharacterHub characters={characters} pendingObras={pendingObras} mode={mode} />;
}
