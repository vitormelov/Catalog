/* eslint-disable @next/next/no-img-element */
import type { HubCharacter } from "./types";

/** Retrato (AniList) em modo "cover" para grades e listas */
export function Portrait({ c, className = "" }: { c: Pick<HubCharacter, "image" | "name">; className?: string }) {
  return c.image ? (
    <img src={c.image} alt={c.name} loading="lazy" draggable={false} className={`h-full w-full object-cover ${className}`} />
  ) : (
    <div className={`flex h-full w-full items-center justify-center bg-hole text-sm text-faint ${className}`}>{c.name.slice(0, 2)}</div>
  );
}

/** Modelo grande: sua imagem de corpo inteiro, ou o retrato numa moldura */
export function Model({ c }: { c: HubCharacter }) {
  if (c.customImage) {
    return (
      <img
        src={c.customImage}
        alt={c.name}
        draggable={false}
        className="h-[230px] w-auto md:h-[480px] max-w-full object-contain"
      />
    );
  }
  return (
    <div className="aspect-[29/40] w-full max-w-[290px] overflow-hidden border-4 md:border-[6px] border-white bg-hole">
      <Portrait c={c} />
    </div>
  );
}
