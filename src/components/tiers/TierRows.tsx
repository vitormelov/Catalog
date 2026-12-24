import { byRank, RANKED_TIERS } from "@/lib/tiers";
import { Portrait } from "../personagens/CharImage";
import { TIER_STYLE } from "../personagens/types";
import { StarScore } from "../StarScore";
import type { Placement } from "./useTiers";

type Item = Placement & { name: string; image: string | null; gold?: boolean };

/** Tier list só para olhar (a de um amigo). A que se arrasta é a TierBoard */
export function TierRows({ items, large }: { items: Item[]; large?: boolean }) {
  return (
    <div className="space-y-2">
      {RANKED_TIERS.map((tier) => (
        <div key={tier} className="flex min-h-[92px] overflow-hidden border border-line">
          <h3 className={`font-display flex w-20 shrink-0 items-center justify-center text-4xl max-sm:w-12 max-sm:text-3xl ${TIER_STYLE[tier]}`}>{tier}</h3>
          <ol className="paper flex flex-1 flex-wrap content-start gap-2 p-2">
            {items.filter((c) => c.tier === tier).sort(byRank).map((c, i) => (
              <li
                key={c.id}
                title={c.name}
                className={`relative overflow-hidden border ${large ? "aspect-[7/10] w-[84px]" : "aspect-[3/4] w-[60px]"} ${c.gold ? "border-[#ffd45c] outline-3 outline-[#ffd45c]" : "border-line"}`}
              >
                <Portrait c={c} />
                {c.gold && <StarScore size={26} className="absolute right-0.5 top-0.5" />}
                <span className="absolute left-0 top-0 bg-coal px-1 text-[13px] font-bold text-white">{i + 1}</span>
                <span className="absolute inset-x-0 bottom-0 truncate bg-mark px-0.5 text-center text-[13px] text-soft">{large ? c.name : c.name.split(" ")[0]}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
