/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { isMasterpiece, scoreName } from "@/lib/labels";
import { TIER_STYLE } from "./personagens/types";
import { StarScore } from "./StarScore";

export type Work = { id: number; name: string; image: string | null; type: string; score: number | null; tier: string | null; position: number; placed?: boolean };

/** Obras em ordem, da melhor para a pior. `hrefs`: para onde cada uma leva, quando não é a sua página da obra */
export function WorksRanking({ works, hrefs }: { works: Work[]; hrefs?: Map<number, string> }) {
  return (
    <ol className="space-y-1.5">
      {works.map((w, i) => (
        <li key={w.id}>
          <Link href={hrefs?.get(w.id) ?? `/obra/${w.id}`} className={`paper group flex items-center gap-3 p-1.5 pr-3 ${isMasterpiece(w.score) ? "gold-label" : ""}`}>
            <span className={`font-display w-9 shrink-0 text-center text-2xl ${i < 3 ? "text-accent" : "text-faint"}`}>{i + 1}</span>
            <div className="h-[72px] w-[50px] shrink-0 overflow-hidden bg-hole">
              {w.image && <img src={w.image} alt="" loading="lazy" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 font-semibold text-ink group-hover:underline">{w.name}</p>
              <p className="text-sm text-faint">{w.type === "ANIME" ? "Anime" : "Mangá"}</p>
            </div>
            {isMasterpiece(w.score) ? (
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-display hidden text-ink sm:block">Obra-prima</span>
                <StarScore size={56} fill="#ffffff" />
              </div>
            ) : w.score != null && (
              <div className="shrink-0 text-right">
                <p className="font-display text-xl text-ink">{w.score.toFixed(1).replace(".", ",")}</p>
                <p className="text-sm text-faint">{scoreName(w.score)}</p>
              </div>
            )}
            {w.tier && <span className={`w-9 shrink-0 py-1 text-center text-lg font-bold ${TIER_STYLE[w.tier]}`}>{w.tier}</span>}
          </Link>
        </li>
      ))}
    </ol>
  );
}
