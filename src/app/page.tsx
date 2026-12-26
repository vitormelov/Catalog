import { ScrollRow } from "@/components/ScrollRow";
import Link from "next/link";
import { Suspense } from "react";
import { CardGridSkeleton, MediaCard, SHELF_GRID } from "@/components/MediaCard";
import { requireUser } from "@/lib/auth";
import { loadEntries } from "@/lib/library";
import { STATUSES, statusLabel } from "@/lib/labels";

type SP = Promise<{ tipo?: string; status?: string; ordem?: string }>;

export default function Home({ searchParams }: { searchParams: SP }) {
  return (
    <div className="space-y-8">
      <h1 className="font-display text-4xl">Biblioteca</h1>
      <Suspense fallback={<CardGridSkeleton />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Library({ searchParams }: { searchParams: SP }) {
  const { tipo, status, ordem } = await searchParams;
  const type = tipo === "MANGA" ? "MANGA" : "ANIME";
  const st = status && (STATUSES as readonly string[]).includes(status) ? status : undefined;

  const all = await loadEntries((await requireUser()).id);
  const stats = {
    anime: all.filter((e) => e.media.type === "ANIME").length,
    manga: all.filter((e) => e.media.type === "MANGA").length,
    eps: all.filter((e) => e.media.type === "ANIME").reduce((s, e) => s + e.progress, 0),
    caps: all.filter((e) => e.media.type === "MANGA").reduce((s, e) => s + e.progress, 0),
    mean: (() => {
      const scored = all.filter((e) => e.score != null);
      return scored.length ? scored.reduce((s, e) => s + (e.score ?? 0), 0) / scored.length : null;
    })(),
  };

  let entries = all.filter((e) => e.media.type === type && (!st || e.status === st));
  const sort = ordem ?? "recentes";
  entries = entries.sort((a, b) => {
    if (sort === "nota") return (b.score ?? -1) - (a.score ?? -1);
    if (sort === "titulo") return a.media.title.localeCompare(b.media.title);
    return b.updatedAt.getTime() - a.updatedAt.getTime();
  });

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { tipo: type === "MANGA" ? type : undefined, status: st, ordem: sort === "recentes" ? undefined : sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };

  const chip = (active: boolean) =>
    `chip ${
 active ? "chip-on" : ""
 }`;

  return (
    <div className="space-y-6">
      {all.length > 0 && (
        <p className="-mt-4 max-w-2xl text-lg text-soft">
          {stats.anime} {stats.anime === 1 ? "anime" : "animes"} e {stats.manga} {stats.manga === 1 ? "mangá" : "mangás"}. Você viu {stats.eps.toLocaleString("pt-BR")} episódios e leu{" "}
          {stats.caps.toLocaleString("pt-BR")} capítulos
          {stats.mean != null && <>, com nota média <strong className="text-accent">{stats.mean.toFixed(1).replace(".", ",")}</strong></>}.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 max-sm:gap-y-0">
        <div className="flex max-sm:w-full">
        <Link href={qs({ tipo: undefined })} className={chip(type === "ANIME")}>Animes</Link>
        <Link href={qs({ tipo: "MANGA" })} className={chip(type === "MANGA")}>Mangás</Link>
        </div>
        <span className="mx-2 h-4 w-px bg-hole max-sm:hidden" />
        <ScrollRow className="max-sm:w-full">
        <Link href={qs({ status: undefined })} className={chip(!st)}>Qualquer status</Link>
        {STATUSES.map((s) => (
          <Link key={s} href={qs({ status: s })} className={chip(st === s)}>
            {statusLabel(s, type)}
          </Link>
        ))}
        </ScrollRow>
        <span className="flex items-center gap-3 text-sm text-faint max-sm:px-3 sm:ml-auto sm:gap-2">
          Ordenar:
          <Link href={qs({ ordem: undefined })} className={`tap ${sort === "recentes" ? "text-accent" : "hover:text-ink"}`}>recentes</Link>
          <Link href={qs({ ordem: "nota" })} className={`tap ${sort === "nota" ? "text-accent" : "hover:text-ink"}`}>nota</Link>
          <Link href={qs({ ordem: "titulo" })} className={`tap ${sort === "titulo" ? "text-accent" : "hover:text-ink"}`}>título</Link>
        </span>
      </div>

      {all.length === 0 ? (
        <div className="border border-dashed border-line p-12 text-center">
          <p className="text-lg text-ink">Comece sua biblioteca</p>
          <p className="mt-1 text-sm text-faint">Busque um anime ou mangá e adicione com sua nota.</p>
          <Link href="/buscar" className="mt-4 inline-block btn px-4 py-2 text-sm font-semibold">
            Buscar obra
          </Link>
        </div>
      ) : entries.length === 0 ? (
        <p className="py-12 text-center text-sm text-faint">{st ? "Nenhuma obra com esse filtro." : type === "MANGA" ? "Nenhum mangá na biblioteca ainda." : "Nenhum anime na biblioteca ainda."}</p>
      ) : (
        <div className={SHELF_GRID}>
          {entries.map((e) => {
            const total = e.media.type === "ANIME" ? e.media.episodes : e.media.chapters;
            const unit = e.media.type === "ANIME" ? "episódio" : "capítulo";
            return (
              <MediaCard
                key={e.id}
                href={`/obra/${e.media.id}`}
                title={e.media.title}
                cover={e.media.coverImage}
                type={e.media.type}
                status={e.status}
                score={e.score}
                favorite={e.favorite}
                progressText={`${unit} ${e.progress}${total ? ` de ${total}` : ""}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
