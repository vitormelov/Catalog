"use client";

import { useRef, useState } from "react";
import { useChartWidth } from "./useChartWidth";
import type { ArcLike } from "@/lib/arcs";

type Ep = { number: number; title: string | null; score: number | null };

const H = 220;
const PAD = { l: 28, r: 8, t: 22, b: 22 };

export function ScoreChart({ episodes, arcs }: { episodes: Ep[]; arcs: ArcLike[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const { ref: box, width: W, narrow } = useChartWidth(900);
  const [hover, setHover] = useState<Ep | null>(null);
  const rated = episodes.filter((e) => e.score != null);
  if (episodes.length === 0) return null;

  const minN = episodes[0].number;
  const maxN = episodes[episodes.length - 1].number;
  const span = Math.max(1, maxN - minN);
  const x = (n: number) => PAD.l + ((n - minN) / span) * (W - PAD.l - PAD.r);
  const y = (s: number) => PAD.t + (1 - s / 10) * (H - PAD.t - PAD.b);

  // linha quebra quando há episódios sem nota no meio
  const segments: Ep[][] = [];
  let cur: Ep[] = [];
  let prev: number | null = null;
  for (const e of rated) {
    if (prev != null && e.number !== prev + 1 && cur.length) {
      segments.push(cur);
      cur = [];
    }
    cur.push(e);
    prev = e.number;
  }
  if (cur.length) segments.push(cur);

  const onMove = (ev: React.PointerEvent) => {
    if (!ref.current || rated.length === 0) return;
    const r = ref.current.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    let best = rated[0];
    for (const e of rated) if (Math.abs(x(e.number) - px) < Math.abs(x(best.number) - px)) best = e;
    setHover(best);
  };

  const showDots = rated.length <= 80;

  return (
    <div ref={box} className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y select-none"
        onPointerDown={onMove}
        onPointerMove={onMove}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
        role="img"
        aria-label="Sua nota por episódio"
      >
        {arcs.map((a, i) => {
          const x1 = x(Math.max(minN, a.start - 0.5));
          const x2 = x(Math.min(maxN, a.end + 0.5));
          if (x2 <= x1) return null;
          return (
            <g key={a.id}>
              <rect x={x1} y={PAD.t} width={x2 - x1} height={H - PAD.t - PAD.b} fill={i % 2 ? "#cfcfe8" : "#dddcf0"} />
              {x2 - x1 > 50 && (
                <text x={x1 + 4} y={PAD.t - 7} fontSize={13} fill="#474464">
                  {a.name.length > (x2 - x1) / 6.5 ? a.name.slice(0, Math.floor((x2 - x1) / 6.5) - 1) + "…" : a.name}
                </text>
              )}
            </g>
          );
        })}
        {[0, 5, 10].map((s) => (
          <g key={s}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(s)} y2={y(s)} stroke="#a9a7c9" strokeWidth={0.5} />
            <text x={PAD.l - 6} y={y(s) + 4} fontSize={13} fill="#5f5c7e" textAnchor="end">{s}</text>
          </g>
        ))}
        <text x={PAD.l} y={H - 6} fontSize={13} fill="#5f5c7e">ep {minN}</text>
        <text x={W - PAD.r} y={H - 6} fontSize={13} fill="#5f5c7e" textAnchor="end">ep {maxN}</text>
        {segments.map((seg, i) =>
          seg.length > 1 ? (
            <polyline
              key={i}
              points={seg.map((e) => `${x(e.number)},${y(e.score!)}`).join(" ")}
              fill="none"
              stroke="#8f2f43"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null,
        )}
        {(showDots ? rated : rated.filter((_, i) => segments.some((s) => s.length === 1 && s[0] === rated[i]))).map((e) => (
          <circle key={e.number} cx={x(e.number)} cy={y(e.score!)} r={4} fill="#8f2f43" stroke="#e9e9f6" strokeWidth={2} />
        ))}
        {hover && (
          <g pointerEvents="none">
            <line x1={x(hover.number)} x2={x(hover.number)} y1={PAD.t} y2={H - PAD.b} stroke="#474464" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={x(hover.number)} cy={y(hover.score!)} r={5} fill="#8f2f43" stroke="#e9e9f6" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover && (
        <div
          className={`pointer-events-none absolute top-2 z-10 ${narrow ? "w-44" : "max-w-64"} -translate-x-1/2 border-2 border-coal bg-white px-3 py-2 text-sm`}
          style={{ left: `${Math.min(narrow ? 72 : 85, Math.max(narrow ? 28 : 15, (x(hover.number) / W) * 100))}%` }}
        >
          <p className="text-soft">Episódio {hover.number}</p>
          {hover.title && <p className="line-clamp-2 text-ink">{hover.title}</p>}
          <p className="mt-0.5 text-sm font-semibold text-accent">{hover.score!.toFixed(1).replace(".", ",")}</p>
        </div>
      )}
      {rated.length === 0 && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-faint">Dê nota aos episódios para ver o gráfico.</p>
      )}
    </div>
  );
}
