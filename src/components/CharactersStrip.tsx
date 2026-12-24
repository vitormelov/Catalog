"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState, useTransition } from "react";
import { importCharacters } from "@/app/actions";

type Mini = { id: number; name: string; image: string | null };

export function CharactersStrip({ mediaId, top, total, trash, synced }: { mediaId: number; top: Mini[]; total: number; trash: number; synced: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const run = () =>
    start(async () => {
      setMsg(null);
      try {
        const n = await importCharacters(mediaId);
        setMsg(`${n} personagens.`);
      } catch {
        setMsg("A AniList não respondeu. Tente de novo.");
      }
    });

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Personagens</h2>
          <p className="mt-1 text-soft">{total ? `${total - trash} personagens${trash ? `, mais ${trash} no lixo` : ""}` : "Nenhum personagem importado ainda."}</p>
        </div>
        <div className="flex items-center gap-3">
          {msg && <span className="text-sm text-soft">{msg}</span>}
          <button onClick={run} disabled={pending} className="border border-line px-3 py-1.5 text-sm text-ink hover:border-accent disabled:opacity-60">
            {pending ? "Importando…" : synced ? "Atualizar" : "Importar personagens"}
          </button>
          {total > 0 && (
            <Link href={`/personagens?obra=${mediaId}`} className="btn tap px-3 py-1.5 text-sm font-semibold">
              Abrir seleção
            </Link>
          )}
        </div>
      </div>
      {top.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {top.map((c) => (
            <Link key={c.id} href={`/personagens?obra=${mediaId}`} className="w-16 shrink-0" title={c.name}>
              <div className="aspect-[3/4] overflow-hidden border border-line bg-hole">
                {c.image && <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <p className="mt-1 truncate text-[13px] text-soft">{c.name}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
