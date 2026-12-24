"use client";

import { useMemo, useState, useTransition } from "react";
import { addPurchases, deletePurchase, updateCollection, updatePurchase, type PurchaseInput } from "@/app/actions";
import { inkOn } from "@/lib/labels";
import { EDITIONS, money, parseMoney, PUBLISHERS, STORES, toMoneyInput } from "@/lib/money";

export type PurchaseRow = {
  id: number;
  volume: number | null;
  label: string | null;
  price: number;
  coverPrice: number | null;
  store: string | null;
  publisher: string | null;
  edition: string | null;
  condition: string;
  date: string; // YYYY-MM-DD
  notes: string | null;
};

export type CollectionInfo = { publisher: string | null; edition: string | null; totalVolumes: number | null; coverPrice: number | null; notes: string | null };

type Props = { mediaId: number; title: string; color: string | null; originalVolumes: number | null; collection: CollectionInfo | null; purchases: PurchaseRow[] };

/** "1-5, 8, 10" -> [1,2,3,4,5,8,10] */
function parseVolumes(text: string): number[] | null {
  const out: number[] = [];
  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return null;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let v = Math.min(a, b); v <= Math.max(a, b) && out.length < 300; v++) out.push(v);
  }
  return out;
}

function formatVolumes(vs: number[]): string {
  const s = [...new Set(vs)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    parts.push(j > i ? `${s[i]}-${s[j]}` : `${s[i]}`);
    i = j;
  }
  return parts.join(", ");
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const fmtDate = (s: string) => s.split("-").reverse().join("/");

export function CollectionPanel({ mediaId, title, color, originalVolumes, collection, purchases }: Props) {
  const [selected, setSelected] = useState<number[]>([]);
  const [form, setForm] = useState<{ mode: "new" } | { mode: "edit"; row: PurchaseRow } | null>(null);
  const [editingCollection, setEditingCollection] = useState(false);
  const [highlight, setHighlight] = useState<number | null>(null);

  const total = collection?.totalVolumes ?? originalVolumes;
  const byVolume = useMemo(() => {
    const m = new Map<number, PurchaseRow[]>();
    for (const p of purchases) if (p.volume != null) m.set(p.volume, [...(m.get(p.volume) ?? []), p]);
    return m;
  }, [purchases]);

  const owned = byVolume.size;
  const spent = purchases.reduce((s, p) => s + p.price, 0);
  const volPurchases = purchases.filter((p) => p.volume != null);
  const avg = volPurchases.length ? volPurchases.reduce((s, p) => s + p.price, 0) / volPurchases.length : null;
  const saved = purchases.reduce((s, p) => s + (p.coverPrice != null ? p.coverPrice - p.price : 0), 0);
  const maxOwned = Math.max(0, ...byVolume.keys());
  const gridSize = Math.max(total ?? 0, maxOwned, 1);
  const missing = total ? Array.from({ length: total }, (_, i) => i + 1).filter((v) => !byVolume.has(v)) : [];
  const unitForRest = collection?.coverPrice ?? avg;
  const toComplete = total && unitForRest != null ? missing.length * unitForRest : null;

  const last = purchases[0];
  const spine = color ?? "#3560ad";

  const toggle = (v: number) => setSelected((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));

  return (
    <section id="colecao" className="scroll-mt-16 lg:scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Coleção</h2>
          <p className="mt-1 text-soft">
            {[collection?.publisher, collection?.edition].filter(Boolean).join(" · ") || "Edição brasileira não definida"}
            {" · "}
            <button onClick={() => setEditingCollection(!editingCollection)} className="text-accent hover:text-accent">
              {editingCollection ? "fechar" : "editar"}
            </button>
          </p>
        </div>
        <button
          onClick={() => setForm({ mode: "new" })}
          className="btn px-3 py-1.5 text-sm font-semibold"
        >
          {selected.length ? `Registrar ${selected.length} volume${selected.length > 1 ? "s" : ""}` : "Registrar compra"}
        </button>
      </div>

      {editingCollection && <CollectionForm mediaId={mediaId} initial={collection} originalVolumes={originalVolumes} onDone={() => setEditingCollection(false)} />}

      <dl className="paper flex flex-wrap gap-x-10 gap-y-3 px-5 py-4">
        <Tile label="Volumes" value={`${owned}${total ? ` / ${total}` : ""}`} />
        <Tile label="Total gasto" value={money(spent)} />
        <Tile label="Média por volume" value={money(avg)} />
        <Tile label="Economia vs capa" value={saved > 0 ? money(saved) : "—"} />
        <Tile label="Para completar" value={total ? (missing.length ? money(toComplete) : "Completa") : "—"} hint={total && missing.length ? `${missing.length} faltando` : undefined} />
      </dl>

      <div>
        <div className="spines flex flex-wrap gap-y-5">
          {Array.from({ length: gridSize }, (_, i) => i + 1).map((v) => {
            const rows = byVolume.get(v);
            const isSel = selected.includes(v);
            return (
              <div key={v} className="spine">
                <button
                  onClick={() => (rows ? setHighlight(highlight === v ? null : v) : toggle(v))}
                  aria-pressed={rows ? highlight === v : isSel}
                  aria-label={rows ? `Volume ${v}, na coleção` : `Volume ${v}, falta`}
                  title={rows ? `Vol. ${v}: ${rows.map((r) => `${money(r.price)} em ${fmtDate(r.date)}`).join(", ")}` : `Vol. ${v}: clique para selecionar`}
                  style={rows ? { background: spine, color: inkOn(spine) } : undefined}
                  className={`relative flex h-44 w-11 flex-col items-center justify-between overflow-hidden py-2 ${
                    rows
                      ? `border-x border-black/25 ${highlight === v ? "outline-4 -outline-offset-4 outline-sun" : ""}`
                      : isSel
                        ? "bg-sun text-coal"
                        : "border-2 border-b-0 border-dashed border-line text-soft hover:border-ink hover:text-ink"
                  }`}
                >
                  {rows && <span className="label max-h-32 overflow-hidden whitespace-nowrap text-[15px] [writing-mode:vertical-rl]">{title}</span>}
                  <span className="font-display mt-auto text-base">{v}</span>
                  {rows && rows.length > 1 && <span className="absolute inset-x-0 top-0 bg-sun text-center text-[13px] font-bold text-coal">×{rows.length}</span>}
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-faint">
          Selecione os volumes que faltam para registrar vários de uma vez.
          {selected.length > 0 && (
            <button onClick={() => setSelected([])} className="ml-2 text-soft hover:text-ink">Limpar seleção</button>
          )}
          {!total && " Defina o total de volumes em “editar” para ver quantos faltam."}
        </p>
      </div>

      {form && (
        <PurchaseForm
          key={form.mode === "edit" ? form.row.id : "new"}
          mediaId={mediaId}
          mode={form.mode}
          initial={
            form.mode === "edit"
              ? {
                  volumes: form.row.volume ? String(form.row.volume) : "",
                  label: form.row.label ?? "",
                  price: toMoneyInput(form.row.price),
                  coverPrice: toMoneyInput(form.row.coverPrice),
                  store: form.row.store ?? "",
                  publisher: form.row.publisher ?? "",
                  edition: form.row.edition ?? "",
                  condition: form.row.condition,
                  date: form.row.date,
                  notes: form.row.notes ?? "",
                }
              : {
                  volumes: selected.length ? formatVolumes(selected) : String((maxOwned || 0) + 1),
                  label: "",
                  price: toMoneyInput(last?.price ?? collection?.coverPrice),
                  coverPrice: toMoneyInput(collection?.coverPrice ?? last?.coverPrice),
                  store: last?.store ?? "",
                  publisher: collection?.publisher ?? last?.publisher ?? "",
                  edition: collection?.edition ?? last?.edition ?? "",
                  condition: "NOVO",
                  date: today(),
                  notes: "",
                }
          }
          editId={form.mode === "edit" ? form.row.id : undefined}
          onDone={() => {
            setForm(null);
            setSelected([]);
          }}
        />
      )}

      {purchases.length > 0 && (
        <div className="paper">
          <table className="w-full text-sm max-sm:block">
            <thead className="max-sm:hidden border-b-2 border-ink text-left text-sm text-faint">
              <tr>
                <th className="px-3 py-2 font-normal">Data</th>
                <th className="px-3 py-2 font-normal">Item</th>
                <th className="px-3 py-2 text-right font-normal">Pago</th>
                <th className="px-3 py-2 text-right font-normal">Capa</th>
                <th className="px-3 py-2 font-normal">Loja</th>
                <th className="px-3 py-2 font-normal" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line max-sm:block">
              {purchases.map((p) => (
                <tr key={p.id} className={`max-sm:grid max-sm:grid-cols-[auto_1fr_auto] max-sm:items-center max-sm:py-1 ${highlight != null && p.volume === highlight ? "bg-mark" : ""}`}>
                  <td className="whitespace-nowrap px-3 py-2 text-soft max-sm:order-2 max-sm:py-0 max-sm:pr-0">{fmtDate(p.date)}</td>
                  <td className="px-3 py-2 text-ink max-sm:col-span-2 max-sm:py-1 max-sm:text-base max-sm:font-semibold">
                    {p.volume != null ? `Vol. ${p.volume}` : p.label || "Item"}
                    {p.volume != null && p.label && <span className="text-faint"> · {p.label}</span>}
                    {p.condition === "USADO" && <span className="ml-2 bg-hole px-1.5 text-[13px] text-soft">usado</span>}
                    {p.notes && <p className="text-sm text-faint">{p.notes}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-ink max-sm:order-1 max-sm:py-1 max-sm:text-base max-sm:font-semibold">{money(p.price)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-faint max-sm:hidden">{p.coverPrice != null ? money(p.coverPrice) : "—"}</td>
                  <td className="px-3 py-2 text-soft max-sm:order-2 max-sm:py-0">{p.store ?? <span className="max-sm:hidden">—</span>}{p.coverPrice != null && <span className="block text-faint sm:hidden">capa {money(p.coverPrice)}</span>}</td>
                  <td className="px-3 py-2 text-right max-sm:order-2 max-sm:py-0">
                    <button onClick={() => setForm({ mode: "edit", row: p })} className="text-sm text-faint hover:text-ink">Editar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-sm text-faint">{label}</dt>
      <dd className="text-xl font-bold tabular-nums text-ink">{value}</dd>
      {hint && <dd className="text-sm text-faint">{hint}</dd>}
    </div>
  );
}

const field = "border border-line px-3 py-2 text-sm text-ink";

type FormValues = {
  volumes: string;
  label: string;
  price: string;
  coverPrice: string;
  store: string;
  publisher: string;
  edition: string;
  condition: string;
  date: string;
  notes: string;
};

function PurchaseForm({ mediaId, mode, initial, editId, onDone }: { mediaId: number; mode: "new" | "edit"; initial: FormValues; editId?: number; onDone: () => void }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof FormValues, val: string) => {
    setV((o) => ({ ...o, [k]: val }));
    setError(null);
  };

  const volumes = parseVolumes(v.volumes);
  const price = parseMoney(v.price);
  const count = volumes?.length ?? 0;

  const submit = () => {
    if (volumes == null) return setError("Volumes: use números, intervalos ou vírgulas, como 1-5, 8.");
    if (mode === "edit" && count > 1) return setError("Ao editar, informe só um volume.");
    if (count === 0 && !v.label.trim()) return setError("Informe os volumes ou dê um nome ao item (ex.: Box 1).");
    if (price == null) return setError("Informe quanto você pagou.");
    if (!v.date) return setError("Informe a data da compra.");
    const input: PurchaseInput = {
      volumes,
      label: v.label,
      price,
      coverPrice: parseMoney(v.coverPrice),
      store: v.store,
      publisher: v.publisher,
      edition: v.edition,
      condition: v.condition,
      date: v.date,
      notes: v.notes,
    };
    start(async () => {
      try {
        if (mode === "edit" && editId != null) await updatePurchase(editId, input);
        else await addPurchases(mediaId, input);
        onDone();
      } catch {
        setError("Não deu para salvar. Tente de novo.");
      }
    });
  };

  return (
    <div className="space-y-3 paper border-t-[6px] border-brick p-4">
      <datalist id="lojas">{STORES.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="editoras">{PUBLISHERS.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="edicoes">{EDITIONS.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="space-y-1">
          <span className="text-sm text-soft">Volumes</span>
          <input value={v.volumes} onChange={(e) => set("volumes", e.target.value)} placeholder="1-5, 8" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Pago {count > 1 ? "por volume" : ""} (R$)</span>
          <input value={v.price} onChange={(e) => set("price", e.target.value)} inputMode="decimal" placeholder="39,90" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Preço de capa (R$)</span>
          <input value={v.coverPrice} onChange={(e) => set("coverPrice", e.target.value)} inputMode="decimal" placeholder="44,90" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Data</span>
          <input type="date" value={v.date} onChange={(e) => set("date", e.target.value)} className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Loja</span>
          <input list="lojas" value={v.store} onChange={(e) => set("store", e.target.value)} placeholder="Amazon" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Editora</span>
          <input list="editoras" value={v.publisher} onChange={(e) => set("publisher", e.target.value)} placeholder="Panini" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Edição</span>
          <input list="edicoes" value={v.edition} onChange={(e) => set("edition", e.target.value)} placeholder="Normal" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Estado</span>
          <select value={v.condition} onChange={(e) => set("condition", e.target.value)} className={`${field} w-full`}>
            <option value="NOVO">Novo</option>
            <option value="USADO">Usado</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <input value={v.label} onChange={(e) => set("label", e.target.value)} placeholder="Nome do item (opcional): Box 1, Edição especial" className={field} />
        <input value={v.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Observação (opcional)" className={field} />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
        <button onClick={submit} disabled={pending} className="btn px-4 py-1.5 text-sm font-semibold disabled:opacity-60">
          {pending ? "Salvando…" : mode === "edit" ? "Salvar" : count > 1 ? `Registrar ${count} volumes` : "Registrar"}
        </button>
        {count > 1 && price != null && <span className="text-sm text-soft">Total {money(price * count)}</span>}
        <button onClick={onDone} className="text-sm text-soft hover:text-ink">Cancelar</button>
        {mode === "edit" && editId != null && (
          <button
            onClick={() => {
              if (confirm("Apagar esta compra?")) start(async () => { await deletePurchase(editId); onDone(); });
            }}
            className="ml-auto text-sm text-faint hover:text-danger"
          >
            Apagar compra
          </button>
        )}
      </div>
    </div>
  );
}

function CollectionForm({ mediaId, initial, originalVolumes, onDone }: { mediaId: number; initial: CollectionInfo | null; originalVolumes: number | null; onDone: () => void }) {
  const [publisher, setPublisher] = useState(initial?.publisher ?? "");
  const [edition, setEdition] = useState(initial?.edition ?? "");
  const [total, setTotal] = useState(initial?.totalVolumes ? String(initial.totalVolumes) : "");
  const [cover, setCover] = useState(toMoneyInput(initial?.coverPrice));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-3 paper p-4">
      <datalist id="editoras-c">{PUBLISHERS.map((s) => <option key={s} value={s} />)}</datalist>
      <datalist id="edicoes-c">{EDITIONS.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="space-y-1">
          <span className="text-sm text-soft">Editora</span>
          <input list="editoras-c" value={publisher} onChange={(e) => setPublisher(e.target.value)} placeholder="Panini" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Edição</span>
          <input list="edicoes-c" value={edition} onChange={(e) => setEdition(e.target.value)} placeholder="Normal" className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Volumes no Brasil</span>
          <input type="number" min={1} value={total} onChange={(e) => setTotal(e.target.value)} placeholder={originalVolumes ? `${originalVolumes} (original)` : "37"} className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Preço de capa (R$)</span>
          <input value={cover} onChange={(e) => setCover(e.target.value)} inputMode="decimal" placeholder="44,90" className={`${field} w-full`} />
        </label>
      </div>
      <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anotações da coleção (opcional)" className={`${field} w-full`} />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              try {
                await updateCollection(mediaId, { publisher, edition, totalVolumes: total ? Number(total) : null, coverPrice: parseMoney(cover), notes });
                onDone();
              } catch {
                setError("Não deu para salvar. Tente de novo.");
              }
            })
          }
          className="btn px-4 py-1.5 text-sm font-semibold disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar coleção"}
        </button>
        <button onClick={onDone} className="text-sm text-soft hover:text-ink">Cancelar</button>
      </div>
      <p className="text-sm text-faint">Volumes no Brasil vazio = usa o total original ({originalVolumes ?? "desconhecido"}). Edições como 3 em 1 têm menos volumes.</p>
    </div>
  );
}
