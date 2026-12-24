import Image from "next/image";
import type { ReactNode } from "react";

/** Capa como caixa de locadora: lombada na cor da obra + frente */
export function CaseCover({ src, alt, color, sizes = "200px", priority, gold, children }: { src: string | null; alt: string; color?: string | null; sizes?: string; priority?: boolean; gold?: boolean; children?: ReactNode }) {
  return (
    <div className={`relative flex aspect-[7/10] w-full ${gold ? "gold-glow" : "shadow-[5px_0_0_rgba(0,0,0,0.22)]"}`}>
      <div className="w-[7%] shrink-0 border-r-2 border-black/30" style={{ background: gold ? "#ffd45c" : color ?? "#3560ad" }} />
      <div className="relative min-w-0 flex-1 overflow-hidden bg-hole">
        {src ? <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover" /> : <span className="block p-3 text-sm">{alt}</span>}
      </div>
      {gold && <span className="gold-shine" />}
      {children}
    </div>
  );
}
