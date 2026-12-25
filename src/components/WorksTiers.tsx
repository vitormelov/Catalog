"use client";

import { useState } from "react";
import { placeWorks } from "@/app/actions";
import { byRank } from "@/lib/tiers";
import { TierRows } from "./tiers/TierRows";
import { useTiers } from "./tiers/useTiers";
import { X1 } from "./tiers/X1";
import { WorksRanking, type Work } from "./WorksRanking";

/** Ranking e tier list de animes e mangás: os dois seguem a nota, e o x1 desempata. `visible` = as que passam no filtro da página */
export function WorksTiers({ works, visible, mode }: { works: Work[]; visible: number[]; mode: "ranking" | "tier" }) {
  const [error, setError] = useState<string | null>(null);
  const [duel, setDuel] = useState<string | null>(null);
  const { items, arrange } = useTiers(works, { save: placeWorks, plural: "obras", filtering: () => false, onError: setError });
  const shown = items.filter((w) => visible.includes(w.id));
  const ranked = shown.filter((w) => w.tier != null).sort(byRank);
  const unscored = shown.length - ranked.length;

  const openDuel = (tier: string) => {
    setDuel(tier);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-4">
      {error && (
        <p className="border border-danger bg-mark px-3 py-2 text-danger">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fechar</button>
        </p>
      )}
      {shown.length === 0 ? (
        <p className="py-12 text-center text-soft">Nenhuma obra com esse filtro. As que você só planeja ver não entram aqui.</p>
      ) : ranked.length === 0 ? (
        <p className="border border-dashed border-line p-12 text-center text-soft">Dê nota às suas obras: o tier e a posição saem dela.</p>
      ) : duel && mode === "tier" ? (
        // o x1 usa o tier inteiro, mesmo com filtro ligado
        <X1
          key={duel}
          kind="obra"
          tier={duel}
          fighters={items.filter((w) => w.tier === duel).map((w) => ({ ...w, subtitle: `${w.type === "ANIME" ? "Anime" : "Mangá"}, nota ${w.score!.toLocaleString("pt-BR")}` }))}
          onOrder={(ids, placed) => arrange(ids, duel, placed)}
          onClose={() => setDuel(null)}
        />
      ) : (
        <section>
          <p className="mb-3 text-soft">
            {mode === "tier" ? "O tier sai da sua nota, e a nota maior fica na frente. Para desempatar notas iguais, use o x1." : "Na ordem das suas notas. Os empates você resolve no x1, na aba Tier list."}
          </p>
          {mode === "tier" ? <TierRows items={ranked} works onDuel={openDuel} /> : <WorksRanking works={ranked} />}
          {unscored > 0 && <p className="mt-2 text-sm text-faint">{unscored === 1 ? "1 obra" : `${unscored} obras`} sem nota</p>}
        </section>
      )}
    </div>
  );
}
