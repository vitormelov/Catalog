"use client";

import { scoreColor } from "@/lib/labels";

const OPTIONS = Array.from({ length: 21 }, (_, i) => (20 - i) / 2);

export function ScoreSelect({
  value,
  onChange,
  label,
  className = "",
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  label: string;
  className?: string;
}) {
  return (
    <select
      aria-label={label}
      value={value == null ? "" : String(value)}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      className={` border border-line px-2 py-1 text-sm font-semibold tabular-nums ${scoreColor(value)} ${className}`}
    >
      <option value="">—</option>
      {OPTIONS.map((o) => (
        <option key={o} value={String(o)}>
          {o.toFixed(1).replace(".", ",")}
        </option>
      ))}
    </select>
  );
}
