import Image from "next/image";
import Link from "next/link";
import { arcFinal, arcStats } from "@/lib/arcs";
import { db } from "@/lib/db";
import { scoreColor } from "@/lib/labels";
import { Empty } from "./Tabs";

/** `hrefs`: links das obras quando é o ranking de um amigo */
type Props = { userId: number; obraId?: number; hrefs?: Map<number, string>; empty: string };

export async function TopEpisodes({ userId, obraId, hrefs, empty }: Props) {
  const rows = await db.episodeRating.findMany({
    where: { userId, score: { not: null }, episode: { media: { entries: { some: { userId } } }, ...(obraId ? { mediaId: obraId } : {}) } },
    include: { episode: { include: { media: { select: { id: true, title: true } } } } },
    orderBy: [{ score: "desc" }, { ratedAt: "asc" }],
    take: 100,
  });
  if (rows.length === 0) return <Empty text={empty} />;
  // a anotação é pessoal: só aparece para você
  const eps = rows.map((r) => ({ ...r.episode, score: r.score, note: hrefs ? null : r.note }));

  return (
    <ol className="space-y-2">
      {eps.map((e, i) => (
        <li key={e.id}>
          <Link href={hrefs?.get(e.media.id) ?? `/obra/${e.media.id}`} className="flex items-center gap-3 paper p-2 pr-3 sm:gap-4 sm:pr-4 hover:border-ink">
            <span className={`font-display w-7 shrink-0 text-center text-xl sm:w-12 sm:text-2xl ${i < 3 ? "text-accent" : "text-faint"}`}>{i + 1}</span>
            <div className="relative h-10 w-16 sm:h-14 sm:w-24 shrink-0 overflow-hidden bg-hole">
              {e.thumbnail && <Image src={e.thumbnail} alt="" fill sizes="96px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold text-ink sm:line-clamp-1">{e.title ?? `Episódio ${e.number}`}</p>
              <p className="truncate text-sm text-faint">ep {e.number} · {e.media.title}</p>
              {e.note && <p className="truncate text-sm text-soft">“{e.note}”</p>}
            </div>
            <span className={`font-display text-2xl ${scoreColor(e.score)}`}>{e.score!.toFixed(1).replace(".", ",")}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export async function TopArcs({ userId, obraId, hrefs, empty }: Props) {
  const arcs = await db.arc.findMany({
    where: { userId, ...(obraId ? { mediaId: obraId } : {}) },
    include: { media: { select: { id: true, title: true, type: true, coverImage: true } } },
  });
  if (arcs.length === 0) return <Empty text={empty} />;

  const mediaIds = [...new Set(arcs.map((a) => a.mediaId))];
  const eps = (
    await db.episodeRating.findMany({
      where: { userId, score: { not: null }, episode: { mediaId: { in: mediaIds } } },
      select: { score: true, episode: { select: { mediaId: true, number: true } } },
    })
  ).map((r) => ({ ...r.episode, score: r.score }));
  const rows = arcs
    .map((a) => {
      const st = arcStats(a, eps.filter((e) => e.mediaId === a.mediaId));
      return { a, ...st, final: arcFinal(a.score, st.avg) };
    })
    .sort((x, y) => (y.final ?? -1) - (x.final ?? -1));

  return (
    <ol className="space-y-2">
      {rows.map(({ a, avg, final }, i) => (
        <li key={a.id}>
          <Link href={hrefs?.get(a.media.id) ?? `/obra/${a.media.id}`} className="flex items-center gap-3 paper p-2 pr-3 sm:gap-4 sm:pr-4 hover:border-ink">
            <span className={`font-display w-7 shrink-0 text-center text-xl sm:w-12 sm:text-2xl ${i < 3 ? "text-accent" : "text-faint"}`}>{i + 1}</span>
            <div className="relative h-14 w-10 shrink-0 overflow-hidden bg-hole">
              {a.media.coverImage && <Image src={a.media.coverImage} alt="" fill sizes="40px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold text-ink sm:line-clamp-1">{a.name}</p>
              <p className="truncate text-sm text-faint">
                {a.media.title} · {a.media.type === "ANIME" ? "eps" : "caps"} {a.start}–{a.end}
                {a.score != null && avg != null && ` · média eps ${avg.toFixed(2).replace(".", ",")}`}
              </p>
            </div>
            <span className={`font-display text-2xl ${scoreColor(final)}`}>{final != null ? final.toFixed(a.score != null ? 1 : 2).replace(".", ",") : "—"}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
