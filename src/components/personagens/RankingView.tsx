import { byRank } from "@/lib/tiers";
import { Empty } from "../Tabs";
import { Portrait } from "./CharImage";
import { TIER_STYLE, type HubCharacter } from "./types";

export function RankingView({ characters, mine }: { characters: HubCharacter[]; mine?: boolean }) {
  const ranked = characters.filter((c) => c.tier != null).sort(byRank);
  const unranked = characters.length - ranked.length;

  return (
    <section>
      {mine && <p className="mb-3 text-soft">A ordem é a da sua Tier list.</p>}
      {ranked.length === 0 ? (
        <Empty text={mine ? "Dê um tier aos personagens na Tier list." : "Nenhum personagem com tier ainda."} />
      ) : (
        <ol className="space-y-1.5">
          {ranked.map((c, i) => (
            <li key={c.id} className="paper flex items-center gap-3 p-1.5 pr-3">
                <span className={`font-display w-9 text-center text-2xl ${i < 3 ? "text-accent" : "text-faint"}`}>{i + 1}</span>
                <div className="h-12 w-9 shrink-0 overflow-hidden">
                  <Portrait c={c} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{c.name}</p>
                  <p className="truncate text-sm text-faint">{[...new Set(c.obras.map((o) => o.title))].join(", ")}</p>
                </div>
                {c.tier && <span className={`w-9 py-1 text-center text-lg font-bold ${TIER_STYLE[c.tier]}`}>{c.tier}</span>}
            </li>
          ))}
        </ol>
      )}
      {unranked > 0 && ranked.length > 0 && <p className="mt-2 text-sm text-faint">{unranked} sem tier</p>}
    </section>
  );
}
