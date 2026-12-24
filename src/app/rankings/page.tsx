import Link from "next/link";
import { Suspense } from "react";
import { Tabs } from "@/components/Tabs";
import { TopArcs, TopEpisodes } from "@/components/TopLists";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

type SP = Promise<{ aba?: string; obra?: string }>;

export default function RankingsPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Rankings</h1>
        <p className="mt-2 text-soft">Seus melhores episódios e arcos, de todas as obras.</p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse bg-hole" />}>
        <Rankings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Rankings({ searchParams }: { searchParams: SP }) {
  const { aba, obra } = await searchParams;
  const { id: userId } = await requireUser();
  const tab = aba === "arcos" ? "arcos" : "episodios";
  const obraId = obra ? Number(obra) : undefined;

  const obras = await db.media.findMany({
    where: { OR: [{ episodeList: { some: { ratings: { some: { userId, score: { not: null } } } } }, entries: { some: { userId } } }, { arcs: { some: { userId } } }] },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });

  const href = (patch: { aba?: string; obra?: string | undefined }) => {
    const p = new URLSearchParams();
    const m = { aba: tab, obra: obraId ? String(obraId) : undefined, ...patch };
    if (m.aba && m.aba !== "episodios") p.set("aba", m.aba);
    if (m.obra) p.set("obra", m.obra);
    const s = p.toString();
    return s ? `/rankings?${s}` : "/rankings";
  };
  const chip = (active: boolean) =>
    `chip ${
 active ? "chip-on" : ""
 }`;

  return (
    <div className="space-y-6">
      <Tabs
        tabs={[
          { href: href({ aba: "episodios" }), label: "Episódios", on: tab === "episodios" },
          { href: href({ aba: "arcos" }), label: "Arcos", on: tab === "arcos" },
          { href: "/?modo=ranking", label: "Animes e mangás" },
          { href: "/personagens?modo=ranking", label: "Personagens" },
        ]}
      />

      {obras.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <Link href={href({ obra: undefined })} className={chip(!obraId)}>Todas as obras</Link>
          {obras.map((o) => (
            <Link key={o.id} href={href({ obra: String(o.id) })} className={chip(obraId === o.id)}>{o.title}</Link>
          ))}
        </div>
      )}

      {tab === "episodios" ? (
        <TopEpisodes userId={userId} obraId={obraId} empty="Nenhum episódio com nota ainda. Abra um anime da biblioteca e importe os episódios." />
      ) : (
        <TopArcs userId={userId} obraId={obraId} empty="Nenhum arco criado ainda. Crie na página de uma obra." />
      )}
    </div>
  );
}
