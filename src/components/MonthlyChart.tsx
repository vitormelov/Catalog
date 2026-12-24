"use client";

import { useState } from "react";
import { money } from "@/lib/money";
import { useChartWidth } from "./useChartWidth";

export type MonthPoint = { key: string; label: string; total: number; count: number };

const H = 220;
const PAD = { l: 8, r: 8, t: 26, b: 24 };

export function MonthlyChart({ data }: { data: MonthPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const { ref, width: W, narrow } = useChartWidth(900);
  const max = Math.max(1, ...data.map((d) => d.total));
  const slot = (W - PAD.l - PAD.r) / data.length;
  const bw = Math.min(48, slot * 0.6);
  const ih = H - PAD.t - PAD.b;
  const maxIdx = data.findIndex((d) => d.total === max);

  return (
    <div ref={ref} className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Gasto por mês" onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="#221e34" strokeWidth={1} />
        {data.map((d, i) => {
          const cx = PAD.l + slot * i + slot / 2;
          const h = d.total > 0 ? Math.max(3, (d.total / max) * ih) : 0;
          const y = H - PAD.b - h;
          const r = Math.min(4, h / 2, bw / 2);
          // barra com cantos arredondados só em cima
          const path = h > 0 ? `M${cx - bw / 2},${H - PAD.b} V${y + r} Q${cx - bw / 2},${y} ${cx - bw / 2 + r},${y} H${cx + bw / 2 - r} Q${cx + bw / 2},${y} ${cx + bw / 2},${y + r} V${H - PAD.b} Z` : "";
          return (
            <g key={d.key} onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)} onClick={() => setHover(i)}>
              <rect x={PAD.l + slot * i} y={PAD.t} width={slot} height={ih + PAD.b} fill="transparent" />
              {hover === i && <rect x={PAD.l + slot * i + 2} y={PAD.t} width={slot - 4} height={ih} fill="#221e34" opacity={0.06} />}
              {h > 0 && <path d={path} fill={hover === null || hover === i ? "#3560ad" : "#8fa6d6"} />}
              {/* no celular cabe um mês sim, um não; o último sempre aparece */}
              {(!narrow || (data.length - 1 - i) % 2 === 0) && <text x={cx} y={H - 7} fontSize={14} fill="#5f5c7e" textAnchor="middle">{d.label}</text>}
              {i === maxIdx && d.total > 0 && hover === null && (
                <text x={Math.min(W - 40, Math.max(40, cx))} y={y - 6} fontSize={14} fill="#221e34" textAnchor="middle">{money(d.total)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 border-2 border-coal bg-white px-3 py-2 text-sm"
          style={{ left: `${Math.min(narrow ? 80 : 88, Math.max(narrow ? 20 : 12, ((PAD.l + slot * hover + slot / 2) / W) * 100))}%` }}
        >
          <p className="text-soft">{data[hover].label}</p>
          <p className="text-sm font-semibold text-ink">{money(data[hover].total)}</p>
          <p className="text-faint">{data[hover].count} {data[hover].count === 1 ? "item" : "itens"}</p>
        </div>
      )}
    </div>
  );
}
