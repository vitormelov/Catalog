import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatLabel, releaseLabel, isMasterpiece } from "@/lib/labels";
import { CaseCover } from "@/components/CaseCover";
import { EntryForm } from "@/components/EntryForm";
import { ObraTracker } from "@/components/ObraTracker";
import { byRank, TRASH } from "@/lib/tiers";
import { CharactersStrip } from "@/components/CharactersStrip";
import { CollectionPanel } from "@/components/CollectionPanel";
import { dateToInput } from "@/lib/money";

type Params = Promise<{ id: string }>;

export default function ObraPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Obra params={params} />
    </Suspense>
  );
}

const toDateInput = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

async function Obra({ params }: { params: Params }) {
  const { id } = await params;
  const mediaId = Number(id);
  if (!Number.isInteger(mediaId)) notFound();
  const { id: userId } = await requireUser();
  const mine = { where: { userId } };
  const media = await db.media.findUnique({ where: { id: mediaId }, include: {
      entries: mine,
      episodeList: { include: { ratings: mine }, orderBy: { number: "asc" } },
      arcs: { ...mine, orderBy: { start: "asc" } },
      purchases: { ...mine, orderBy: [{ date: "desc" }, { id: "desc" }] },
      collections: mine,
      characters: { include: { character: { select: { id: true, name: true, image: true, ratings: mine } } } },
    },
  });
  const entry = media?.entries[0];
  if (!media || !entry) notFound();
  const characters = media.characters.map(({ character: { ratings, ...c } }) => ({ ...c, tier: ratings[0]?.tier ?? null, position: ratings[0]?.position ?? 0 }));

  const genres: string[] = JSON.parse(media.genres);
  const anime = media.type === "ANIME";
  const facts = [
    anime ? "Anime" : "Mangá",
    media.format === "MANGA" ? null : formatLabel(media.format),
    media.seasonYear,
    releaseLabel(media.releaseStatus),
    anime ? (media.episodes ? `${media.episodes} episódios` : null) : media.chapters ? `${media.chapters} capítulos` : null,
    !anime && media.volumes ? `${media.volumes} volumes` : null,
    media.averageScore != null ? `AniList ${(media.averageScore / 10).toFixed(1).replace(".", ",")}` : null,
  ].filter(Boolean);

  return (
    <div className="-mt-8">
      <div className="relative left-1/2 h-44 w-screen -translate-x-1/2 overflow-hidden border-b-[6px] border-coal sm:h-60" style={{ background: media.color ?? "#3560ad" }}>
        {media.bannerImage && <Image src={media.bannerImage} alt="" fill priority sizes="100vw" className="object-cover" />}
      </div>

      <div className="relative grid grid-cols-[116px_minmax(0,1fr)] gap-x-4 gap-y-5 md:grid-cols-[230px_minmax(0,1fr)] md:gap-8">
        <div className="max-md:contents md:-mt-24">
          <div className="max-md:-mt-12">
          <CaseCover src={media.coverImage} alt={media.title} color={media.color} sizes="230px" priority gold={isMasterpiece(entry.score)} />
          </div>
          <div className="flex justify-between gap-4 max-md:order-1 max-md:col-span-2 md:block">
          <a
            href={`https://anilist.co/${anime ? "anime" : "manga"}/${media.anilistId}`}
            target="_blank"
            rel="noreferrer"
            className="tap block text-center text-soft underline md:mt-3"
          >
            Ver na AniList ↗
          </a>
          <Link href={`/cenas?obra=${media.id}&nova=1`} className="tap block text-center text-accent underline md:mt-2">
            + Guardar uma cena
          </Link>
          </div>
        </div>

        <div className="min-w-0 max-md:contents md:space-y-6 md:pt-6">
          <div className="max-md:pt-3 max-md:text-sm">
            <h1 className="font-display text-xl [overflow-wrap:anywhere] sm:text-3xl md:text-4xl">{media.title}</h1>
            {(media.titleEnglish || media.titleNative) && (
              <p className="mt-2 text-soft">{[media.titleNative, media.titleEnglish].filter(Boolean).join(", ")}</p>
            )}
            <p className="mt-1 text-soft">{facts.join(", ")}</p>
            {genres.length > 0 && <p className="mt-1 text-soft">{genres.join(", ")}</p>}
          </div>

          <div className="max-md:order-2 max-md:col-span-2">
          <EntryForm
            key={`p${entry.progress}`}
            mediaId={media.id}
            type={media.type}
            total={anime ? media.episodes : media.chapters}
            totalVolumes={media.volumes}
            initial={{
              status: entry.status,
              score: entry.score,
              progress: entry.progress,
              progressVolumes: entry.progressVolumes,
              review: entry.review ?? "",
              favorite: entry.favorite,
              startedAt: toDateInput(entry.startedAt),
              finishedAt: toDateInput(entry.finishedAt),
            }}
          />
          </div>

          {media.description && (
            <details className="paper p-4 max-md:order-3 max-md:col-span-2">
              <summary className="cursor-pointer text-sm text-soft">Sinopse (em inglês, da AniList)</summary>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-soft">{media.description}</p>
            </details>
          )}
        </div>
      </div>

      {!anime && (
        <div className="mt-12">
          <CollectionPanel
            mediaId={media.id}
            title={media.title}
            color={media.color}
            originalVolumes={media.volumes}
            collection={media.collections[0] ?? null}
            purchases={media.purchases.map((p) => ({
              id: p.id,
              volume: p.volume,
              label: p.label,
              price: p.price,
              coverPrice: p.coverPrice,
              store: p.store,
              publisher: p.publisher,
              edition: p.edition,
              condition: p.condition,
              date: dateToInput(p.date),
              notes: p.notes,
            }))}
          />
        </div>
      )}

      <div className="mt-12">
        <CharactersStrip
          mediaId={media.id}
          total={media.characters.length}
          trash={characters.filter((c) => c.tier === TRASH).length}
          synced={!!media.charactersSyncedAt}
          top={characters.filter((c) => c.tier !== TRASH).sort(byRank).slice(0, 20)}
        />
      </div>

      <div className="mt-12">
        <ObraTracker
          mediaId={media.id}
          type={media.type}
          totalEpisodes={media.episodes}
          totalChapters={media.chapters}
          syncedAt={media.episodesSyncedAt?.toISOString() ?? null}
          episodes={media.episodeList.map((e) => ({
            id: e.id,
            number: e.number,
            title: e.title,
            filler: e.filler,
            recap: e.recap,
            malScore: e.malScore,
            thumbnail: e.thumbnail,
            score: e.ratings[0]?.score ?? null,
            note: e.ratings[0]?.note ?? null,
          }))}
          arcs={media.arcs.map((a) => ({ id: a.id, name: a.name, start: a.start, end: a.end, score: a.score, description: a.description }))}
        />
      </div>
    </div>
  );
}
