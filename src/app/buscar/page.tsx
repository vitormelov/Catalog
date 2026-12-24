import { CaseCover } from "@/components/CaseCover";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { searchMedia, type MediaType } from "@/lib/anilist";
import { formatLabel } from "@/lib/labels";
import { AddButton } from "@/components/AddButton";
import { CardGridSkeleton, SHELF_GRID } from "@/components/MediaCard";

type SP = Promise<{ q?: string; tipo?: string }>;

export default function BuscarPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Adicionar obra</h1>
        <p className="mt-2 text-soft">Busca na AniList. Os dados ficam salvos no seu catálogo.</p>
      </div>
      <Suspense fallback={<SearchForm />}>
        <SearchFormWithParams searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<CardGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchFormWithParams({ searchParams }: { searchParams: SP }) {
  const { q, tipo } = await searchParams;
  return <SearchForm q={q} tipo={tipo} />;
}

function SearchForm({ q = "", tipo = "ANIME" }: { q?: string; tipo?: string }) {
  return (
    <form className="flex flex-wrap gap-2" action="/buscar">
      <input
        name="q"
        defaultValue={q}
        placeholder="One Piece, Vagabond, Frieren…"
        autoFocus
        className="min-w-64 flex-1 border border-line bg-hole px-3 py-2 text-sm text-ink"
      />
      <select
        name="tipo"
        defaultValue={tipo}
        className="border border-line bg-hole px-3 py-2 text-sm text-ink"
      >
        <option value="ANIME">Anime</option>
        <option value="MANGA">Mangá</option>
      </select>
      <button className="btn px-4 py-2 text-sm font-semibold">Buscar</button>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const { q, tipo } = await searchParams;
  if (!q?.trim()) return <p className="text-sm text-faint">Digite um nome para buscar.</p>;
  const type: MediaType = tipo === "MANGA" ? "MANGA" : "ANIME";

  let results;
  try {
    results = await searchMedia(q.trim(), type);
  } catch {
    return <p className="text-sm text-danger">A AniList não respondeu. Espere alguns segundos e tente de novo.</p>;
  }
  if (results.length === 0) return <p className="text-sm text-faint">Nada encontrado para “{q}”.</p>;

  const owned = await db.media.findMany({
    where: { anilistId: { in: results.map((r) => r.id) }, entries: { some: { userId: me.id } } },
    select: { id: true, anilistId: true },
  });
  const ownedMap = new Map(owned.map((o) => [o.anilistId, o.id]));

  return (
    <div className={SHELF_GRID}>
      {results.map((m) => {
        const cover = m.coverImage.extraLarge ?? m.coverImage.large;
        const year = m.seasonYear ?? m.startDate?.year;
        const localId = ownedMap.get(m.id);
        const count = m.type === "ANIME" ? (m.episodes ? `${m.episodes} eps` : "") : m.chapters ? `${m.chapters} caps` : "";
        return (
          <div key={m.id}>
            <div className="shelf-box pt-4">
              <CaseCover src={cover} alt={m.title.romaji} color={m.coverImage.color} />
            </div>
            <div className="paper shelf-edge flex flex-col px-3 py-2">
            <p className="line-clamp-2 font-semibold leading-tight text-ink">{m.title.romaji}</p>
            <p className="mb-auto mt-0.5 text-sm text-faint">
              {[formatLabel(m.format), year, count, m.averageScore != null ? `média ${(m.averageScore / 10).toFixed(1).replace(".", ",")}` : ""].filter(Boolean).join(", ")}
            </p>
            {localId ? (
              <Link href={`/obra/${localId}`} className="mt-2 block bg-coal py-1.5 max-sm:py-2.5 text-center text-sm font-semibold text-white">
                Já está na biblioteca
              </Link>
            ) : (
              <AddButton anilistId={m.id} type={m.type} />
            )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
