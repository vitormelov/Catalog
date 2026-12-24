"use client";

import { useState } from "react";
import { placeWorks } from "@/app/actions";
import { isMasterpiece } from "@/lib/labels";
import { byRank } from "@/lib/tiers";
import { TierBoard } from "./tiers/TierBoard";
import { useTiers } from "./tiers/useTiers";
import { WorksRanking, type Work } from "./WorksRanking";

/** Ranking e tier list de animes e mangás. `visible` = as que passam no filtro da página */
export function WorksTiers({ works, visible, mode }: { works: Work[]; visible: number[]; mode: "ranking" | "tier" }) {
  const [error, setError] = useState<string | null>(null);
  const { items, place, toast } = useTiers(works, { save: placeWorks, plural: "obras", filtering: (all) => visible.length < all.length, onError: setError });
  const shown = items.filter((w) => visible.includes(w.id));
  const ranked = shown.filter((w) => w.tier != null).sort(byRank);

  return (
    <div className="space-y-4">
      {error && (
        <p className="border border-danger bg-mark px-3 py-2 text-danger">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fechar</button>
        </p>
      )}
      {shown.length === 0 ? (
        <p className="py-12 text-center text-soft">Nenhuma obra com esse filtro. As que você só planeja ver não entram aqui.</p>
      ) : mode === "tier" ? (
        <TierBoard items={shown.map((w) => ({ ...w, gold: isMasterpiece(w.score) }))} onPlace={place} large />
      ) : ranked.length === 0 ? (
        <p className="border border-dashed border-line p-12 text-center text-soft">Coloque suas obras nos tiers, na aba Tier list, para montar o ranking.</p>
      ) : (
        <section>
          <p className="mb-3 text-soft">A ordem é a da sua Tier list.</p>
          <WorksRanking works={ranked} />
          {shown.length > ranked.length && <p className="mt-2 text-sm text-faint">{shown.length - ranked.length} sem tier</p>}
        </section>
      )}
      {toast}
    </div>
  );
}
