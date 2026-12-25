import Image from "next/image";
import type { ReactNode } from "react";

/** Capa da obra; `gold`: moldura das obras-primas, por dentro, para ficar na mesma largura da etiqueta */
export function CaseCover({ src, alt, sizes = "200px", priority, gold, children }: { src: string | null; alt: string; sizes?: string; priority?: boolean; gold?: boolean; children?: ReactNode }) {
  return (
    <div className={`relative aspect-[7/10] w-full ${gold ? "gold-glow" : ""}`}>
      <div className="relative h-full overflow-hidden bg-hole">
        {src ? <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover" /> : <span className="block p-3 text-sm">{alt}</span>}
      </div>
      {gold && <span className="gold-shine" />}
      {children}
    </div>
  );
}
