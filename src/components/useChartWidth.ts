"use client";

import { useEffect, useRef, useState } from "react";

/** Largura do gráfico em telas estreitas: desenhado no tamanho real, o texto continua legível. No computador, `wide` */
export function useChartWidth(wide: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(wide);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width > 0 && e.contentRect.width < 560 ? Math.round(e.contentRect.width) : wide));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [wide]);
  return { ref, width, narrow: width !== wide };
}
