import Link from "next/link";
import { Suspense } from "react";
import { ListCards } from "@/components/ListCards";
import { RankingView } from "@/components/personagens/RankingView";
import { Empty, Tabs } from "@/components/Tabs";
import { TierRows } from "@/components/tiers/TierRows";
import { WorksRanking } from "@/components/WorksRanking";
import { loadCharacters, loadEntries, rankable, toWork } from "@/lib/library";
import { friendLinks, openProfile } from "@/lib/profile";
import { byRank, isRanked } from "@/lib/tiers";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ ver?: string; modo?: string }> };

const VIEWS = [
  ["animes", "Animes"],
  ["mangas", "Mangás"],
  ["personagens", "Personagens"],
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
  const view = VIEWS.find(([v]) => v === ver)?.[0] ?? "animes";
  const tier = modo !== "ranking";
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
      <Tabs tabs={VIEWS.map(([v, label]) => ({ href: v === "animes" ? base : `${base}?ver=${v}`, label, on: v === view }))} />
      {view !== "listas" && (
        <div className="flex gap-2">
          {[true, false].map((t) => (
            <Link key={String(t)} href={`${base}?ver=${view}${t ? "" : "&modo=ranking"}`} aria-current={t === tier ? "page" : undefined} className={`chip ${t === tier ? "chip-on" : ""}`}>
              {t ? "Tier list" : "Ranking"}
            </Link>
          ))}
        </div>
      )}
      {(view === "animes" || view === "mangas") && <Obras userId={user.id} type={view === "mangas" ? "MANGA" : "ANIME"} tier={tier} hrefs={hrefs} />}
      {view === "personagens" && <Personagens userId={user.id} tier={tier} />}
      {view === "listas" && <ListCards userId={user.id} base={`${base}/listas`} empty="Nenhuma lista criada ainda." />}
    </div>
  );
}

async function Obras({ userId, type, tier, hrefs }: { userId: number; type: string; tier: boolean; hrefs: Map<number, string> }) {
  const works = rankable(await loadEntries(userId)).map(toWork);
  const ranked = works.filter((w) => w.type === type && w.tier != null).sort(byRank);
  if (!ranked.length) return <Empty text={type === "MANGA" ? "Nenhum mangá com nota ainda." : "Nenhum anime com nota ainda."} />;
  if (tier) return <TierRows items={ranked} works hrefs={hrefs} />;
  return (
    <section>
      <p className="mb-3 text-soft">Na ordem das notas.</p>
      <WorksRanking works={ranked} hrefs={hrefs} />
    </section>
  );
}

async function Personagens({ userId, tier }: { userId: number; tier: boolean }) {
  const ranked = (await loadCharacters(userId)).filter((c) => isRanked(c.tier));
  if (!ranked.length) return <Empty text="Nenhum personagem com tier ainda." />;
  return tier ? <TierRows items={ranked} /> : <RankingView characters={ranked} />;
}
