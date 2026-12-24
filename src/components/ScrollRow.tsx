"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Linha de abas ou filtros que rola de lado no celular: mostra o item ativo e esmaece a borda quando há mais */
export function ScrollRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<Element | null>(null);
  const mark = () => {
    const el = ref.current;
    if (el) el.dataset.more = String(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  };
  useEffect(() => {
    const el = ref.current;
    const on = el?.querySelector<HTMLElement>(".chip-on, [aria-current]");
    if (el && on && on !== last.current) {
      const a = on.getBoundingClientRect(), b = el.getBoundingClientRect();
      el.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
    }
    last.current = on ?? null;
    mark();
  });
  useEffect(() => {
    window.addEventListener("resize", mark);
    return () => window.removeEventListener("resize", mark);
  }, []);
  return <div ref={ref} onScroll={mark} className={`scroll-row flex overflow-x-auto [scrollbar-width:none] ${className}`}>{children}</div>;
}
