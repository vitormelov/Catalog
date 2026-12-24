import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, MONTHS } from "@/lib/money";
import { MonthlyChart, type MonthPoint } from "@/components/MonthlyChart";
import { GoToManga } from "@/components/GoToManga";

type SP = Promise<{ ano?: string }>;

export default function GastosPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Gastos searchParams={searchParams} />
    </Suspense>
  );
}

async function Gastos({ searchParams }: { searchParams: SP }) {
  const { ano } = await searchParams;
  const { id: userId } = await requireUser();
  const [all, mangas] = await Promise.all([
    db.purchase.findMany({ where: { userId }, include: { media: { select: { id: true, title: true, coverImage: true } } }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
    db.media.findMany({ where: { type: "MANGA", entries: { some: { userId } } }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
  ]);

  const years = [...new Set(all.map((p) => p.date.getUTCFullYear()))].sort((a, b) => b - a);
  const year = ano && /^\d{4}$/.test(ano) ? Number(ano) : null;
  const list = year ? all.filter((p) => p.date.getUTCFullYear() === year) : all;

  const now = new Date();
  const total = list.reduce((s, p) => s + p.price, 0);
  const vols = list.filter((p) => p.volume != null);
  const avg = vols.length ? vols.reduce((s, p) => s + p.price, 0) / vols.length : null;
  const saved = list.reduce((s, p) => s + (p.coverPrice != null ? p.coverPrice - p.price : 0), 0);
  const thisMonth = all
    .filter((p) => p.date.getUTCFullYear() === now.getFullYear() && p.date.getUTCMonth() === now.getMonth())
    .reduce((s, p) => s + p.price, 0);

  // meses: ano escolhido (jan-dez) ou últimos 12 meses
  const months: MonthPoint[] = [];
  if (year) {
    for (let m = 0; m < 12; m++) months.push({ key: `${year}-${m}`, label: MONTHS[m], total: 0, count: 0 });
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: `${MONTHS[d.getMonth()]}${d.getMonth() === 0 || i === 11 ? ` ${String(d.getFullYear()).slice(2)}` : ""}`, total: 0, count: 0 });
    }
  }
  const idx = new Map(months.map((m, i) => [m.key, i]));
  for (const p of all) {
    const i = idx.get(`${p.date.getUTCFullYear()}-${p.date.getUTCMonth()}`);
    if (i != null) {
      months[i].total += p.price;
      months[i].count++;
    }
  }

  const group = (keyOf: (p: (typeof list)[number]) => string | null) => {
    const m = new Map<string, { total: number; count: number }>();
    for (const p of list) {
      const k = keyOf(p) ?? "Não informado";
      const g = m.get(k) ?? { total: 0, count: 0 };
      g.total += p.price;
      g.count++;
      m.set(k, g);
    }
    return [...m.entries()].map(([name, g]) => ({ name, ...g })).sort((a, b) => b.total - a.total);
  };

  const bySeries = (() => {
    const m = new Map<number, { id: number; title: string; cover: string | null; total: number; vols: Set<number>; count: number }>();
    for (const p of list) {
      const g = m.get(p.media.id) ?? { id: p.media.id, title: p.media.title, cover: p.media.coverImage, total: 0, vols: new Set<number>(), count: 0 };
      g.total += p.price;
      g.count++;
      if (p.volume != null) g.vols.add(p.volume);
      m.set(p.media.id, g);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  })();

  const chip = (active: boolean) =>
    `chip ${
 active ? "chip-on" : ""
 }`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Gastos com mangá</h1>
          <p className="mt-2 text-soft">Quanto você gastou, onde e com quais séries.</p>
        </div>
        <GoToManga mangas={mangas} />
      </div>

      {all.length === 0 ? (
        <div className="border border-dashed border-line p-12 text-center">
          <p className="text-lg text-ink">Registre sua primeira compra</p>
          <p className="mt-1 text-sm text-faint">
            {mangas.length
              ? "Escolha um mangá em “Registrar compra” e marque os volumes que você tem."
              : "Adicione um mangá à biblioteca e registre os volumes na página dele."}
          </p>
          {mangas.length === 0 && (
            <Link href="/buscar?tipo=MANGA" className="mt-4 inline-block btn px-4 py-2 text-sm font-semibold">
              Buscar mangá
            </Link>
          )}
        </div>
      ) : (
        <>
          {years.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Link href="/gastos" className={chip(!year)}>Tudo</Link>
              {years.map((y) => (
                <Link key={y} href={`/gastos?ano=${y}`} className={chip(year === y)}>{y}</Link>
              ))}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
            <dl className="paper self-start px-6 pb-6 pt-5">
              <dt className="font-bold text-ink">{year ? `Total em ${year}` : "Total gasto"}</dt>
              <dd className="font-display mb-4 border-b-2 border-dashed border-ink pb-4 text-4xl text-accent">{money(total)}</dd>
              <Line label="Volumes comprados" value={String(vols.length)} />
              <Line label="Média por volume" value={money(avg)} />
              <Line label="Economia sobre a capa" value={saved > 0 ? money(saved) : "—"} />
              <Line label="Este mês" value={money(thisMonth)} />
            </dl>
            <section className="paper p-5">
              <h2 className="mb-3 text-lg font-bold text-ink">{year ? `Gasto por mês em ${year}` : "Gasto por mês, últimos 12 meses"}</h2>
              <MonthlyChart data={months} />
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
            <section>
              <h2 className="mb-3 text-lg font-bold text-ink">Por série</h2>
              <ul className="space-y-1.5">
                {bySeries.map((s) => (
                  <li key={s.id}>
                    <Link href={`/obra/${s.id}#colecao`} className="flex items-center gap-3 paper p-1.5 pr-3 hover:border-ink">
                      <div className="relative h-12 w-8 shrink-0 overflow-hidden bg-hole">
                        {s.cover && <Image src={s.cover} alt="" fill sizes="32px" className="object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">{s.title}</p>
                        <Bar value={s.total} max={bySeries[0].total} />
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular-nums text-ink">{money(s.total)}</p>
                        <p className="text-[13px] text-faint">{s.vols.size} vol{s.vols.size === 1 ? "" : "s"}{s.count > s.vols.size ? ` · ${s.count} itens` : ""}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <div className="space-y-6">
              <Breakdown title="Por loja" rows={group((p) => p.store)} />
              <Breakdown title="Por editora" rows={group((p) => p.publisher)} />
            </div>
          </div>

          <section>
            <h2 className="mb-3 text-lg font-bold text-ink">Compras recentes</h2>
            <div className="paper">
              <table className="w-full text-sm max-sm:block">
                <tbody className="divide-y divide-line max-sm:block">
                  {list.slice(0, 25).map((p) => (
                    <tr key={p.id} className="max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:py-1.5">
                      <td className="whitespace-nowrap px-3 py-2 text-faint max-sm:order-2 max-sm:py-0.5">{p.date.toISOString().slice(0, 10).split("-").reverse().join("/")}</td>
                      <td className="px-3 py-2 max-sm:py-0.5">
                        <Link href={`/obra/${p.media.id}#colecao`} className="text-ink hover:text-ink">{p.media.title}</Link>
                        <span className="text-faint"> · {p.volume != null ? `vol. ${p.volume}` : p.label ?? "item"}</span>
                      </td>
                      <td className="px-3 py-2 text-faint max-sm:order-3 max-sm:py-0.5 max-sm:text-right">{p.store ?? ""}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-ink max-sm:order-1 max-sm:py-0.5 max-sm:font-semibold">{money(p.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="text-soft">{label}</dt>
      <dd className="font-bold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="mt-1 h-2 w-full bg-hole">
      <div className="h-full bg-royal" style={{ width: `${Math.max(2, (value / max) * 100)}%` }} />
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { name: string; total: number; count: number }[] }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold text-ink">{title}</h2>
      <ul className="space-y-2 paper p-3">
        {rows.slice(0, 8).map((r) => (
          <li key={r.name}>
            <div className="flex justify-between text-sm">
              <span className="text-soft">{r.name}</span>
              <span className="tabular-nums text-ink">
                {money(r.total)} <span className="text-[13px] text-faint">· {r.count}</span>
              </span>
            </div>
            <Bar value={r.total} max={rows[0].total} />
          </li>
        ))}
      </ul>
    </section>
  );
}
