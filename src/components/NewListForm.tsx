"use client";

import { useState, useTransition } from "react";
import { createList } from "@/app/actions";

const KINDS = [
  ["CHARACTER", "Personagens"],
  ["MEDIA", "Obras"],
  ["EPISODE", "Episódios"],
  ["ARC", "Arcos"],
  ["SCENE", "Cenas"],
  ["FREE", "Livre (texto)"],
] as const;

export function NewListForm() {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<string>("CHARACTER");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = "border border-line px-3 py-2 text-sm text-ink";

  return (
    <form
      className="space-y-2 paper p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) return setError("Dê um nome à lista.");
        start(async () => {
          try {
            await createList(title, kind, description);
          } catch (err) {
            if (err && typeof err === "object" && "digest" in err) throw err;
            setError("Não deu para criar. Tente de novo.");
          }
        });
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input value={title} onChange={(e) => { setTitle(e.target.value); setError(null); }} placeholder="Top 10 vilões" aria-label="Nome da lista" className={`${field} min-w-56 flex-1`} />
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo de lista" className={field}>
          {KINDS.map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        <button disabled={pending} className="btn px-4 py-2 text-sm font-semibold disabled:opacity-60">
          {pending ? "Criando…" : "Criar lista"}
        </button>
      </div>
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição (opcional)" aria-label="Descrição" className={`${field} w-full`} />
      {error && <p className="text-sm text-danger">{error}</p>}
    </form>
  );
}
