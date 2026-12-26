"use client";

import { useId, useRef, useState, useTransition } from "react";
import { removeFromLibrary, updateEntry, type EntryUpdate } from "@/app/actions";
import { isMasterpiece, STATUSES, scoreColor, SCORE_NAMES, scoreName, statusLabel } from "@/lib/labels";
import { StarScore } from "./StarScore";

type Props = {
  mediaId: number;
  type: string;
  total: number | null;
  totalVolumes: number | null;
  initial: EntryUpdate;
};

export function EntryForm({ mediaId, type, total, totalVolumes, initial }: Props) {
  const [v, setV] = useState<EntryUpdate>(initial);
  const [base, setBase] = useState<EntryUpdate>(initial);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  const anime = type === "ANIME";
  const dirty = JSON.stringify(v) !== JSON.stringify(base);

  const set = <K extends keyof EntryUpdate>(k: K, val: EntryUpdate[K]) => {
    setV((old) => ({ ...old, [k]: val }));
    setSaved("idle");
  };

  const save = () =>
    start(async () => {
      setSaved("saving");
      try {
        const result = await updateEntry(mediaId, v);
        setV(result);
        setBase(result);
        setSaved("saved");
      } catch {
        setSaved("error");
      }
    });

  const field = "border border-line px-3 py-2 text-sm text-ink";

  return (
    <div className="space-y-5 paper p-5">
      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => {
              set("status", s);
              if (s === "COMPLETED" && total) set("progress", total);
            }}
            className={`chip ${
 v.status === s ? "chip-on" : ""
 }`}
          >
            {statusLabel(s, type)}
          </button>
        ))}
        <button
          onClick={() => set("favorite", !v.favorite)}
          className={`ml-auto chip ${v.favorite ? "chip-on" : ""}`}
        >
          {v.favorite ? "♥ Favorito" : "♡ Favoritar"}
        </button>
      </div>

      <div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-soft">Sua nota</p>
            <p className={isMasterpiece(v.score) ? "font-display text-3xl text-ink" : "text-2xl font-bold text-ink"}>{v.score != null ? scoreName(v.score) : "Sem nota"}</p>
          </div>
          {isMasterpiece(v.score) ? <StarScore size={88} className="anim-star -my-4" /> : <span className={`font-display text-5xl ${scoreColor(v.score)}`}>{v.score != null ? v.score.toFixed(1).replace(".", ",") : "—"}</span>}
        </div>
        <input
          type="range"
          min={0}
          max={10}
          step={0.5}
          value={v.score ?? 0}
          onChange={(e) => set("score", Number(e.target.value))}
          className="mt-2 w-full"
          aria-label="Nota de 0 a 10"
          aria-valuetext={v.score != null ? `${v.score.toLocaleString("pt-BR")}, ${scoreName(v.score)}` : "Sem nota"}
        />
        <div className="flex justify-between text-[13px] text-faint">
          <span>0</span><span>5</span><span>10</span>
        </div>
        <div className="mt-2 flex items-start justify-between gap-4 text-sm">
          <details className="min-w-0 flex-1">
            <summary className="text-soft hover:text-ink">Ver a escala</summary>
            <ul className="mt-2 grid gap-x-4 sm:grid-cols-2">
              {SCORE_NAMES.map((name, n) => {
                const on = v.score != null && Math.floor(v.score) === n;
                return (
                  <li key={name}>
                    <button onClick={() => set("score", n)} aria-pressed={on} className={`flex w-full gap-3 px-2 py-1.5 text-left hover:bg-mark ${on ? "bg-mark font-bold text-accent" : "text-ink"}`}>
                      <span className="w-14 shrink-0 tabular-nums">{n === 0 || n === 10 ? n : `${n} ou ${n},5`}</span>
                      {name}
                    </button>
                  </li>
                );
              }).reverse()}
            </ul>
          </details>
          {v.score != null && <button onClick={() => set("score", null)} className="shrink-0 text-faint hover:text-ink">Remover nota</button>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`space-y-1 ${anime ? "sm:col-span-2" : ""}`}>
          <span className="text-sm text-soft">{anime ? "Episódio atual" : "Capítulo atual"}</span>
          <div className="flex items-center gap-2">
            <button onClick={() => set("progress", Math.max(0, v.progress - 1))} className="border border-line px-3 py-2 text-sm hover:border-ink">−</button>
            <input type="number" min={0} max={total ?? undefined} value={v.progress} onChange={(e) => set("progress", Number(e.target.value))} className={`${field} w-24 text-center`} />
            <button onClick={() => set("progress", total ? Math.min(total, v.progress + 1) : v.progress + 1)} className="border border-line px-3 py-2 text-sm hover:border-ink">+</button>
            <span className="text-sm text-faint">/ {total ?? "?"}</span>
          </div>
        </label>
        {!anime && (
          <label className="space-y-1">
            <span className="text-sm text-soft">Volume atual</span>
            <div className="flex items-center gap-2">
              <input type="number" min={0} value={v.progressVolumes} onChange={(e) => set("progressVolumes", Number(e.target.value))} className={`${field} w-24 text-center`} />
              <span className="text-sm text-faint">/ {totalVolumes ?? "?"}</span>
            </div>
          </label>
        )}
        <DateField label="Começou em" value={v.startedAt} onChange={(d) => set("startedAt", d)} className={field} />
        <DateField label="Terminou em" value={v.finishedAt} onChange={(d) => set("finishedAt", d)} className={field} />
      </div>

      <label className="block space-y-1">
        <span className="text-sm text-soft">Sua resenha</span>
        <textarea
          rows={4}
          value={v.review}
          onChange={(e) => set("review", e.target.value)}
          placeholder="O que achou? Melhores momentos, o que incomodou…"
          className={`${field} w-full resize-y`}
        />
      </label>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={pending}
          className="btn px-5 py-2 text-sm font-semibold disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <span className="text-sm text-faint">
          {saved === "saved" && !dirty ? "Salvo" : saved === "error" ? <span className="text-danger">Não deu para salvar. Tente de novo.</span> : dirty ? "Alterações não salvas" : ""}
        </span>
        <button
          onClick={() => {
            if (confirm("Remover esta obra da biblioteca? Suas notas dela serão apagadas.")) start(() => removeFromLibrary(mediaId));
          }}
          className="ml-auto text-sm text-faint hover:text-danger"
        >
          Remover da biblioteca
        </button>
      </div>
    </div>
  );
}

/** Sem data = a pessoa não lembra. Escolher uma data desmarca o "Não lembro" */
function DateField({ label, value, onChange, className }: { label: string; value: string | null; onChange: (d: string | null) => void; className: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [choosing, setChoosing] = useState(false); // desmarcou e ainda vai escolher
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-3 text-sm text-soft">
        <label htmlFor={id}>{label}</label>
        <label className="tap flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={!value && !choosing}
            aria-label={`${label}: não lembro`}
            onChange={(e) => {
              setChoosing(!e.target.checked);
              if (e.target.checked) return onChange(null);
              input.current?.focus();
              try {
                input.current?.showPicker();
              } catch {
                // navegador sem essa função: o campo já está em foco
              }
            }}
          />
          Não lembro
        </label>
      </div>
      <input ref={input} id={id} type="date" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} onBlur={() => setChoosing(false)} className={`${className} w-full`} />
    </div>
  );
}
