import Link from "next/link";
import { Suspense } from "react";
import { ListCards } from "@/components/ListCards";
import { RankingView } from "@/components/personagens/RankingView";
import { Empty, Tabs } from "@/components/Tabs";
import { TierRows } from "@/components/tiers/TierRows";
import { TopArcs, TopEpisodes } from "@/components/TopLists";
import { WorksRanking } from "@/components/WorksRanking";
import { isMasterpiece } from "@/lib/labels";
import { loadCharacters, loadEntries, rankable, toWork } from "@/lib/library";
import { friendLinks, openProfile } from "@/lib/profile";
import { byRank, isRanked } from "@/lib/tiers";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ ver?: string; modo?: string }> };

const VIEWS = [
  ["obras", "Animes e mangás"],
  ["personagens", "Personagens"],
  ["episodios", "Episódios"],
  ["arcos", "Arcos"],
  ["listas", "Listas"],
] as const;

export default function PerfilPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Perfil {...props} />
    </Suspense>
  );
}

async function Perfil({ params, searchParams }: Props) {
  const { me, user } = await openProfile((await params).username);
  const { ver, modo } = await searchParams;
  const view = VIEWS.find(([v]) => v === ver)?.[0] ?? "obras";
  const tier = modo === "tier";
  const base = `/u/${user.username}`;
  const hrefs = await friendLinks(me.id, user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl [overflow-wrap:anywhere]">{user.name}</h1>
        <p className="mt-2 text-lg text-soft">
          @{user.username}
          {user.id === me.id && ". É assim que seus amigos veem você."}
        </p>
      </div>
      <Tabs tabs={VIEWS.map(([v, label]) => ({ href: v === "obras" ? base : `${base}?ver=${v}`, label, on: v === view }))} />
      {(view === "obras" || view === "personagens") && (
        <div className="flex gap-2">
          {[false, true].map((t) => (
            <Link key={String(t)} href={`${base}?ver=${view}${t ? "&modo=tier" : ""}`} aria-current={t === tier ? "page" : undefined} className={`chip ${t === tier ? "chip-on" : ""}`}>
              {t ? "Tier list" : "Ranking"}
            </Link>
          ))}
        </div>
      )}
      {view === "obras" && <Obras userId={user.id} tier={tier} hrefs={hrefs} />}
      {view === "personagens" && <Personagens userId={user.id} tier={tier} />}
      {view === "episodios" && <TopEpisodes userId={user.id} hrefs={hrefs} empty="Nenhum episódio com nota ainda." />}
      {view === "arcos" && <TopArcs userId={user.id} hrefs={hrefs} empty="Nenhum arco criado ainda." />}
      {view === "listas" && <ListCards userId={user.id} base={`${base}/listas`} empty="Nenhuma lista criada ainda." />}
    </div>
  );
}

async function Obras({ userId, tier, hrefs }: { userId: number; tier: boolean; hrefs: Map<number, string> }) {
  const works = rankable(await loadEntries(userId)).map(toWork);
  const ranked = works.filter((w) => w.tier != null).sort(byRank);
  if (tier) return ranked.length ? <TierRows items={ranked.map((w) => ({ ...w, gold: isMasterpiece(w.score) }))} large /> : <Empty text="Nenhuma obra com tier ainda." />;
  // quem ainda não montou a tier list aparece pela nota
  const list = ranked.length ? ranked : works.filter((w) => w.score != null);
  if (!list.length) return <Empty text="Nenhuma obra com nota ou tier ainda." />;
  return (
    <section>
      <p className="mb-3 text-soft">{ranked.length ? "Na ordem da tier list." : "Na ordem das notas."}</p>
      <WorksRanking works={list} hrefs={hrefs} />
    </section>
  );
}

async function Personagens({ userId, tier }: { userId: number; tier: boolean }) {
  const ranked = (await loadCharacters(userId)).filter((c) => isRanked(c.tier));
  if (!ranked.length) return <Empty text="Nenhum personagem com tier ainda." />;
  return tier ? <TierRows items={ranked} /> : <RankingView characters={ranked} />;
}
