import Link from "next/link";
import { byRank, RANKED_TIERS, toFight, WORK_TIERS } from "@/lib/tiers";
import { Portrait } from "../personagens/CharImage";
import { TIER_STYLE } from "../personagens/types";
import { StarScore } from "../StarScore";
import type { Placement } from "./useTiers";

type Item = Placement & { name: string; image: string | null; score?: number | null };
type Props = {
  items: Item[];
  /** Obras: capas maiores, com a nota, e os tiers que saem dela */
  works?: boolean;
  hrefs?: Map<number, string>;
  /** Mostra o botão do x1 nos tiers com notas iguais */
  onDuel?: (tier: string) => void;
};

/** Tier list sem arrastar: a de um amigo e a de animes e mangás, que segue as notas. A que se arrasta é a TierBoard */
export function TierRows({ items, works, hrefs, onDuel }: Props) {
  return (
    <div className="space-y-2">
      {(works ? WORK_TIERS : RANKED_TIERS).map((tier) => {
        const list = items.filter((c) => c.tier === tier).sort(byRank);
        const ties = list.some((c, i) => i > 0 && list[i - 1].score === c.score);
        const waiting = toFight(list);
        return (
          <div key={tier} className="flex min-h-[92px] overflow-hidden border border-line">
            <div className="flex w-20 shrink-0 flex-col max-sm:w-12">
              <h3 className={`font-display flex flex-1 flex-col items-center justify-center text-4xl max-sm:text-3xl ${TIER_STYLE[tier]}`}>
                {tier}
                {works && <span className="label mt-1 font-sans text-[13px]">{RANGE[tier]}</span>}
              </h3>
              {onDuel && ties && (
                <button
                  onClick={() => onDuel(tier)}
                  aria-label={`x1 do tier ${tier}, ${waiting ? `${waiting} para desempatar` : "tudo em ordem"}`}
                  title={waiting ? `${waiting} para desempatar` : "Tudo em ordem"}
                  className="bg-coal py-1 text-sm font-bold text-white hover:bg-white hover:text-coal"
                >
                  x1{waiting ? ` +${waiting}` : " ✓"}
                </button>
              )}
            </div>
            <ol className="paper flex flex-1 flex-wrap content-start gap-2 p-2">
              {list.map((c, i) => {
                const gold = works && c.score === 10;
                const cover = (
                  <>
                    <Portrait c={c} />
                    {gold ? (
                      <StarScore size={26} className="absolute right-0.5 top-0.5" />
                    ) : works && c.score != null && (
                      <span className="sticker absolute right-0 top-0 px-1 pb-1 pt-0.5 text-[13px]">{c.score.toLocaleString("pt-BR")}</span>
                    )}
                    <span className="absolute left-0 top-0 bg-coal px-1 text-[13px] font-bold text-white">{i + 1}</span>
                    <span className="absolute inset-x-0 bottom-0 truncate bg-mark px-0.5 text-center text-[13px] text-soft">{works ? c.name : c.name.split(" ")[0]}</span>
                  </>
                );
                return (
                  <li key={c.id} title={c.name} className={`relative overflow-hidden border ${works ? "aspect-[7/10] w-[84px]" : "aspect-[3/4] w-[60px]"} ${gold ? "border-[#ffd45c] outline-3 outline-[#ffd45c]" : "border-line"}`}>
                    {works ? <Link href={hrefs?.get(c.id) ?? `/obra/${c.id}`} className="block h-full">{cover}</Link> : cover}
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </div>
  );
}

const RANGE: Record<string, string> = { S: "10", A: "9 e 9,5", B: "8 e 8,5", C: "7 e 7,5", D: "6 e 6,5", E: "5 e 5,5", F: "até 4,5" };
