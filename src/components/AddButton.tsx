"use client";

import { useState, useTransition } from "react";
import { addToLibrary } from "@/app/actions";

export function AddButton({ anilistId, type }: { anilistId: number; type: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const anime = type === "ANIME";
  const options = [
    ["CURRENT", anime ? "Vendo" : "Lendo"],
    ["COMPLETED", "Completo"],
    ["PLANNING", "Depois"],
  ] as const;

  return (
    <div className="mt-2">
      <div className="grid grid-cols-2 gap-1 sm:flex">
        {options.map(([value, label]) => (
          <button
            key={value}
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                try {
                  await addToLibrary(anilistId, value);
                } catch (e) {
                  if (e && typeof e === "object" && "digest" in e && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw e;
                  setError("Não deu para adicionar. Tente de novo.");
                }
              })
            }
            className="label flex-1 border max-sm:first:col-span-2 border-line px-1 py-1 text-[13px] text-soft hover:border-accent hover:text-accent disabled:opacity-50"
          >
            {pending ? "…" : label}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-[13px] text-danger">{error}</p>}
    </div>
  );
}
