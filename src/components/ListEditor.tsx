"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { addListItem, deleteList, removeListItem, reorderList, updateList, updateListItem } from "@/app/actions";
import { scoreColor } from "@/lib/labels";
import { tierName, tierOrder } from "@/lib/tiers";
import { TIER_STYLE } from "./personagens/types";
import type { Candidate } from "@/lib/lists";

type Item = { id: number; refId: number | null; title: string; subtitle: string | null; image: string | null; score: number | null; tier: string | null; comment: string | null };
type ListInfo = { id: number; title: string; description: string | null; kind: string; kindLabel: string };

export function ListEditor({ list, items: serverItems, candidates }: { list: ListInfo; items: Item[]; candidates: Candidate[] }) {
  // ordem local (otimista) enquanto salva; volta para a do servidor quando os itens mudam
  const [order, setOrder] = useState<{ base: Item[]; ids: number[] } | null>(null);
  const items = useMemo(() => {
    if (!order || order.base !== serverItems) return serverItems;
    const byId = new Map(serverItems.map((i) => [i.id, i]));
    return order.ids.map((id) => byId.get(id)!).filter(Boolean);
  }, [order, serverItems]);

  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingHeader, setEditingHeader] = useState(false);
  const [pending, start] = useTransition();

  const commit = (ids: number[]) => {
    setOrder({ base: serverItems, ids });
    start(async () => {
      try {
        await reorderList(list.id, ids);
      } catch {
        setError("Não deu para salvar a nova ordem.");
        setOrder(null);
      }
    });
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const ids = items.map((i) => i.id);
    const [x] = ids.splice(from, 1);
    ids.splice(to, 0, x);
    commit(ids);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/listas" className="tap text-sm text-faint hover:text-soft">← Listas</Link>
        {editingHeader ? (
          <HeaderForm list={list} onDone={() => setEditingHeader(false)} />
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-accent">{list.kindLabel} · {items.length} {items.length === 1 ? "item" : "itens"}</p>
              <h1 className="font-display text-3xl text-ink [overflow-wrap:anywhere] sm:text-5xl">{list.title}</h1>
              {list.description && <p className="mt-1 text-sm text-soft">{list.description}</p>}
            </div>
            <button onClick={() => setEditingHeader(true)} className="text-sm text-faint hover:text-ink">Editar lista</button>
          </div>
        )}
      </div>

      {error && (
        <p className="border border-danger bg-mark px-3 py-2 text-sm text-danger">
          {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fechar</button>
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section>
          {items.length === 0 ? (
            <p className="border border-dashed border-line p-10 text-center text-sm text-faint">Adicione itens em “Adicionar”.</p>
          ) : (
            <ol className="space-y-2">
              {items.map((it, i) => (
                <li
                  key={it.id}
                  draggable
                  onDragStart={() => setDragId(it.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverId(it.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragId != null) move(items.findIndex((x) => x.id === dragId), i);
                    setDragId(null);
                    setOverId(null);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  className={`flex items-center gap-2 border paper p-2 sm:gap-3 sm:pr-3 transition ${
 overId === it.id && dragId !== it.id ? "border-accent" : "border-line"
 } ${dragId === it.id ? "opacity-40" : ""}`}
                >
                  <span className="cursor-grab select-none px-1 text-faint max-sm:hidden pointer-coarse:hidden active:cursor-grabbing" aria-hidden>⋮⋮</span>
                  <span className={`font-display w-7 shrink-0 text-center text-xl sm:w-10 sm:text-3xl ${i < 3 ? "text-accent" : "text-faint"}`}>{i + 1}</span>
                  {list.kind !== "FREE" && (
                    <div className={`shrink-0 overflow-hidden bg-hole ${list.kind === "EPISODE" || list.kind === "SCENE" ? "h-9 w-14 sm:h-12 sm:w-20" : "h-14 w-10"}`}>
                      {it.image && <img src={it.image} alt="" draggable={false} className="h-full w-full object-cover" />}
                    </div>
                  )}
                  <ItemBody item={it} isFree={list.kind === "FREE"} />
                  {it.tier && <TierTag tier={it.tier} />}
                  {it.score != null && <span className={`text-lg font-semibold tabular-nums ${scoreColor(it.score)}`}>{it.score.toFixed(1).replace(".", ",")}</span>}
                  <div className="flex flex-col">
                    <button onClick={() => move(i, i - 1)} disabled={i === 0 || pending} aria-label="Subir" className="px-1 text-sm text-faint hover:text-ink disabled:opacity-20 max-sm:w-10 max-sm:text-base max-sm:text-ink">▲</button>
                    <button onClick={() => move(i, i + 1)} disabled={i === items.length - 1 || pending} aria-label="Descer" className="px-1 text-sm text-faint hover:text-ink disabled:opacity-20 max-sm:w-10 max-sm:text-base max-sm:text-ink">▼</button>
                  </div>
                  <button
                    onClick={() => start(async () => { await removeListItem(it.id); })}
                    aria-label={`Tirar ${it.title} da lista`}
                    className="px-1 text-lg leading-none text-faint hover:text-danger max-sm:w-8 max-sm:text-2xl"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ol>
          )}
          {items.length > 1 && <p className="mt-2 text-sm text-faint"><span className="max-sm:hidden pointer-coarse:hidden">Arraste pelos pontinhos ou use </span><span className="sm:not-pointer-coarse:hidden">Use </span>▲ ▼ para reordenar.</p>}
        </section>

        <aside className="space-y-3">
          <h2 className="text-sm font-semibold text-soft">Adicionar</h2>
          {list.kind === "FREE" ? <FreeAdder listId={list.id} /> : <Picker listId={list.id} candidates={candidates} taken={new Set(items.map((i) => i.refId!))} kind={list.kind} />}
        </aside>
      </div>
    </div>
  );
}

function ItemBody({ item, isFree }: { item: Item; isFree: boolean }) {
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState(item.comment ?? "");
  const [text, setText] = useState(item.title);
  const [pending, start] = useTransition();
  const field = "w-full border border-line px-2 py-1 text-sm text-ink";

  if (editing)
    return (
      <div className="min-w-0 flex-1 space-y-1">
        {isFree && <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Texto do item" className={field} />}
        <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comentário" aria-label="Comentário" className={field} autoFocus={!isFree} />
        <div className="flex gap-3 text-sm">
          <button
            onClick={() => start(async () => { await updateListItem(item.id, comment, isFree ? text : undefined); setEditing(false); })}
            className="text-accent hover:text-accent"
          >
            {pending ? "Salvando…" : "Salvar"}
          </button>
          <button onClick={() => setEditing(false)} className="text-faint hover:text-soft">Cancelar</button>
        </div>
      </div>
    );

  return (
    <button onClick={() => setEditing(true)} className="min-w-0 flex-1 text-left" title="Clique para comentar">
      <p className="line-clamp-2 text-sm font-semibold text-ink sm:line-clamp-1">{item.title}</p>
      {item.subtitle && <p className="truncate text-sm text-faint">{item.subtitle}</p>}
      {item.comment ? <p className="truncate text-sm italic text-soft">“{item.comment}”</p> : <p className="text-[13px] text-faint">+ comentário</p>}
    </button>
  );
}

function TierTag({ tier }: { tier: string }) {
  return <span className={`shrink-0 px-2 py-0.5 text-sm font-bold ${TIER_STYLE[tier] ?? ""}`}>{tierName(tier)}</span>;
}

function Picker({ listId, candidates, taken, kind }: { listId: number; candidates: Candidate[]; taken: Set<number>; kind: string }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"nota" | "nome">("nota");
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState<number | null>(null);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    let r = candidates.filter((c) => !taken.has(c.refId));
    if (t) r = r.filter((c) => c.title.toLowerCase().includes(t) || c.subtitle.toLowerCase().includes(t));
    r = [...r].sort((a, b) => (sort === "nota" ? (b.score ?? -1) - (a.score ?? -1) || tierOrder(a.tier ?? null) - tierOrder(b.tier ?? null) : 0) || a.title.localeCompare(b.title));
    return r.slice(0, 60);
  }, [q, candidates, taken, sort]);

  if (candidates.length === 0)
    return (
      <p className="border border-dashed border-line p-6 text-sm text-faint">
        Nada desse tipo no seu catálogo ainda.
        {kind === "SCENE" && " Guarde cenas na página Cenas."}
        {kind === "ARC" && " Crie arcos na página de uma obra."}
        {kind === "EPISODE" && " Importe episódios na página de um anime."}
      </p>
    );

  return (
    <div className="space-y-2">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar no seu catálogo"
        aria-label="Buscar item"
        className="w-full border border-line px-3 py-2 text-sm text-ink"
      />
      <div className="flex items-center gap-3 text-sm text-faint sm:gap-2">
        Ordenar:
        <button onClick={() => setSort("nota")} className={sort === "nota" ? "text-accent" : "hover:text-ink"}>{kind === "CHARACTER" ? "tier" : "sua nota"}</button>
        <button onClick={() => setSort("nome")} className={sort === "nome" ? "text-accent" : "hover:text-ink"}>nome</button>
      </div>
      <ul className="max-h-[520px] space-y-1 overflow-y-auto pr-1 max-sm:max-h-[60vh]">
        {results.map((c) => (
          <li key={c.refId}>
            <button
              disabled={pending}
              onClick={() => {
                setAdding(c.refId);
                start(async () => {
                  await addListItem(listId, { refId: c.refId });
                  setAdding(null);
                });
              }}
              className="flex w-full items-center gap-2 border border-line p-1.5 text-left hover:border-accent disabled:opacity-60"
            >
              <div className="h-10 w-8 shrink-0 overflow-hidden bg-hole">
                {c.image && <img src={c.image} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ink">{c.title}</p>
                <p className="truncate text-[13px] text-faint">{c.subtitle}</p>
              </div>
              {c.tier && <TierTag tier={c.tier} />}
              {c.score != null && <span className={`text-sm font-semibold ${scoreColor(c.score)}`}>{c.score.toFixed(1).replace(".", ",")}</span>}
              <span className="px-1 text-faint">{adding === c.refId ? "…" : "+"}</span>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="p-3 text-sm text-faint">Nada encontrado.</li>}
      </ul>
    </div>
  );
}

function FreeAdder({ listId }: { listId: number }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return setError("Escreva o item.");
        start(async () => {
          await addListItem(listId, { text });
          setText("");
        });
      }}
    >
      <input
        value={text}
        onChange={(e) => { setText(e.target.value); setError(null); }}
        placeholder="Luta do Gojo contra o Sukuna"
        aria-label="Novo item"
        className="w-full border border-line px-3 py-2 text-sm text-ink"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <button disabled={pending} className="btn px-4 py-1.5 text-sm font-semibold disabled:opacity-60">
        {pending ? "Adicionando…" : "Adicionar"}
      </button>
    </form>
  );
}

function HeaderForm({ list, onDone }: { list: ListInfo; onDone: () => void }) {
  const [title, setTitle] = useState(list.title);
  const [description, setDescription] = useState(list.description ?? "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const field = "w-full border border-line px-3 py-2 text-sm text-ink";
  return (
    <div className="mt-2 space-y-2 paper p-4">
      <input value={title} onChange={(e) => { setTitle(e.target.value); setError(null); }} aria-label="Nome da lista" className={field} />
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição" aria-label="Descrição" className={field} />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
        <button
          disabled={pending}
          onClick={() => {
            if (!title.trim()) return setError("Dê um nome à lista.");
            start(async () => { await updateList(list.id, title, description); onDone(); });
          }}
          className="btn px-4 py-1.5 text-sm font-semibold disabled:opacity-60"
        >
          Salvar
        </button>
        <button onClick={onDone} className="text-sm text-soft hover:text-ink">Cancelar</button>
        <button
          onClick={() => {
            if (confirm(`Apagar a lista "${list.title}"? Os itens do catálogo continuam.`)) start(() => deleteList(list.id));
          }}
          className="ml-auto text-sm text-faint hover:text-danger"
        >
          Apagar lista
        </button>
      </div>
    </div>
  );
}
