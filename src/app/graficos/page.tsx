import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Empty, Tabs } from "@/components/Tabs";
import { requireUser } from "@/lib/auth";
import { scoreName, STATUSES, statusLabel } from "@/lib/labels";
import { loadEntries } from "@/lib/library";
import { animeExtras, computeStats, type Group } from "@/lib/stats";

type SP = Promise<{ tipo?: string }>;

const int = (n: number) => n.toLocaleString("pt-BR");
const dec = (n: number) => n.toFixed(1).replace(".", ",");
const plural = (n: number, one: string, many: string) => `${int(n)} ${n === 1 ? one : many}`;
/** 7 → "7"; 7.5 → "7,5" */
const score = (n: number) => String(n).replace(".", ",");

function duration(min: number) {
  const h = Math.round(min / 60);
  if (min < 60) return `${min} min`;
  if (h < 24) return plural(h, "hora", "horas");
  const days = plural(Math.floor(h / 24), "dia", "dias");
  return h % 24 ? `${days} e ${h % 24} h` : days;
}

/** Animes e mangás nunca se somam: cada aba tem os seus números */
export default function GraficosPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl">Gráficos</h1>
      <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
        <Graficos searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Graficos({ searchParams }: { searchParams: SP }) {
  const anime = (await searchParams).tipo !== "MANGA";
  const type = anime ? "ANIME" : "MANGA";
  const entries = (await loadEntries((await requireUser()).id)).filter((e) => e.media.type === type);
  const s = computeStats(entries, anime ? await animeExtras(entries.map((e) => e.media.anilistId)) : null);

  return (
    <div className="space-y-6">
      <Tabs tabs={[{ href: "/graficos", label: "Animes", on: anime }, { href: "/graficos?tipo=MANGA", label: "Mangás", on: !anime }]} />
      {entries.length === 0 ? (
        <Empty text={anime ? "Nenhum anime na biblioteca ainda." : "Nenhum mangá na biblioteca ainda."} />
      ) : (
        <>
          <Totals s={s} anime={anime} />
          {/* cada coluna corre sozinha, para um quadro alto não abrir buraco na outra */}
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <Card title="Situação" note="Toque em uma linha para ver as obras.">
                <Bars
                  rows={STATUSES.map((st) => ({
                    name: statusLabel(st, type),
                    value: s.status(st),
                    text: s.status(st) ? `${int(s.status(st))} (${Math.round((s.status(st) / entries.length) * 100)}%)` : "0",
                    href: `/?${anime ? "" : "tipo=MANGA&"}status=${st}`,
                  }))}
                />
              </Card>
              {s.scores.length > 0 && s.mean != null && (
                <Card title="Suas notas" note={`${plural(s.scored, "obra com nota", "obras com nota")}. A média é ${dec(s.mean)} (${scoreName(s.mean).toLowerCase()}).`}>
                  <Columns data={s.scores.map((c) => ({ label: score(c.value), count: c.count, minor: c.value % 1 !== 0 }))} />
                </Card>
              )}
              <TopWorks s={s} anime={anime} />
              {s.formats.length > 1 && (
                <Card title="Formatos">
                  <Groups rows={s.formats} />
                </Card>
              )}
              {s.finished.length > 0 && (
                <Card title="Terminados por ano" note="Só entram as obras com data de término.">
                  <Columns data={s.finished.map((c) => ({ label: String(c.value), count: c.count }))} />
                </Card>
              )}
            </div>
            <div className="space-y-6">
              {s.genres.length > 0 && (
                <Card title="Gêneros" note="Uma obra pode ter mais de um gênero.">
                  <Groups rows={s.genres.slice(0, 10)} />
                </Card>
              )}
              {s.studios.length > 0 && (
                <Card title="Estúdios">
                  <Groups rows={s.studios.slice(0, 8)} />
                </Card>
              )}
              {s.decades.length > 0 && (
                <Card title="Década de lançamento">
                  <Columns data={s.decades.map((c) => ({ label: String(c.value), count: c.count }))} />
                </Card>
              )}
            </div>
          </div>
          <Versus s={s} />
        </>
      )}
    </div>
  );
}

type Stats = ReturnType<typeof computeStats>;

function Totals({ s, anime }: { s: Stats; anime: boolean }) {
  const extra = [
    anime && s.minutes == null && "Não consegui buscar a duração dos episódios agora. Tente de novo mais tarde.",
    anime && s.minutes != null && s.noDuration > 0 && `${plural(s.noDuration, "anime ficou", "animes ficaram")} fora do tempo, porque a duração não é conhecida.`,
    !anime && s.noProgress > 0 && `${plural(s.noProgress, "mangá completo está", "mangás completos estão")} sem capítulos lidos. Preencha na página da obra para entrar na soma.`,
  ].filter(Boolean);
  return (
    <section className="screen px-5 py-6 sm:px-8">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
        <Big label={anime ? "Animes completos" : "Mangás completos"} value={int(s.status("COMPLETED"))} />
        <Big label={anime ? "Episódios vistos" : "Capítulos lidos"} value={int(s.progress)} />
        {anime ? (
          <Big label="Tempo assistindo" value={s.minutes == null ? "—" : duration(s.minutes)} sub={s.minutes != null && s.minutes >= 24 * 60 ? `${int(Math.round(s.minutes / 60))} horas no total` : undefined} />
        ) : (
          <Big label="Volumes lidos" value={int(s.volumes)} />
        )}
        <Big label="Favoritos" value={int(s.favorites)} />
      </dl>
      {extra.map((t) => (
        <p key={String(t)} className="mt-5 text-sm text-soft">{t}</p>
      ))}
    </section>
  );
}

function Big({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <dt className="text-soft">{label}</dt>
      <dd className="font-display mt-1 text-[26px] text-accent sm:text-3xl">{value}</dd>
      {sub && <dd className="mt-1 text-sm text-faint">{sub}</dd>}
    </div>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="paper p-5">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {note && <p className="text-sm text-soft">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Bars({ rows }: { rows: { name: string; value: number; text: string; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const row = (
          <>
            <span className="flex justify-between gap-4 text-[15px]">
              <span className="min-w-0 truncate text-ink group-hover:underline">{r.name}</span>
              <span className="shrink-0 tabular-nums text-soft">{r.text}</span>
            </span>
            <span className="mt-1 block h-3 bg-hole">
              <span className="block h-full rounded-r-[4px] bg-royal" style={{ width: r.value ? `${Math.max(1.5, (r.value / max) * 100)}%` : 0 }} />
            </span>
          </>
        );
        return <li key={r.name}>{r.href ? <Link href={r.href} className="group block">{row}</Link> : row}</li>;
      })}
    </ul>
  );
}

const Groups = ({ rows }: { rows: Group[] }) => (
  <Bars rows={rows.map((g) => ({ name: g.name, value: g.count, text: g.mean == null ? int(g.count) : `${int(g.count)}, média ${dec(g.mean)}` }))} />
);

/** Colunas com o número em cima. `minor`: sem espaço no celular, o rótulo só aparece no computador */
function Columns({ data }: { data: { label: string; count: number; minor?: boolean }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const tight = data.length > 11;
  return (
    <ul className="flex">
      {data.map((d) => (
        <li key={d.label} className="min-w-0 flex-1 text-center">
          <span className="sr-only">{`${d.label}: ${d.count}`}</span>
          <div aria-hidden className="flex h-48 flex-col justify-end border-b border-ink px-px">
            {d.count > 0 && (
              <>
                <span className="text-sm font-semibold tabular-nums text-ink">{d.count}</span>
                <span className="mx-auto w-full max-w-12 rounded-t-[4px] bg-royal" style={{ height: `${(d.count / max) * 86}%` }} />
              </>
            )}
          </div>
          <span aria-hidden className={`mt-1 block text-sm tabular-nums text-soft ${tight && d.minor ? "max-sm:invisible" : ""}`}>{d.label}</span>
        </li>
      ))}
    </ul>
  );
}

function TopWorks({ s, anime }: { s: Stats; anime: boolean }) {
  const byTime = anime && s.minutes != null;
  const value = (w: Stats["works"][number]) => (byTime ? w.minutes : w.progress);
  const top = s.works.filter((w) => value(w) > 0).sort((a, b) => value(b) - value(a)).slice(0, 8);
  if (!top.length) return null;
  return (
    <Card title={byTime ? "Onde foi o seu tempo" : anime ? "Mais episódios vistos" : "Mais capítulos lidos"}>
      <Bars
        rows={top.map((w) => ({
          name: w.title,
          value: value(w),
          text: byTime ? duration(w.minutes) : plural(w.progress, anime ? "episódio" : "capítulo", anime ? "episódios" : "capítulos"),
          href: `/obra/${w.id}`,
        }))}
      />
    </Card>
  );
}

function Versus({ s }: { s: Stats }) {
  if (s.publicMean == null || s.myComparedMean == null) return null;
  const lists = [
    ["Você gostou mais", s.above],
    ["Você gostou menos", s.below],
  ] as const;
  return (
    <Card title="Você e o público" note={`Nas mesmas obras, sua média é ${dec(s.myComparedMean)} e a do público da AniList é ${dec(s.publicMean)}.`}>
      <div className="grid gap-6 lg:grid-cols-2">
        {lists.map(([title, rows]) => (
          <div key={title}>
            <h3 className="font-bold text-ink">{title}</h3>
            {rows.length === 0 ? (
              <p className="mt-2 text-soft">Nenhuma obra com diferença de meio ponto ou mais.</p>
            ) : (
              <table className="mt-1 w-full table-fixed text-[15px]">
                <thead>
                  <tr className="text-sm text-soft">
                    <th className="text-left font-normal">Obra</th>
                    <th className="w-14 text-right font-normal">Você</th>
                    <th className="w-16 text-right font-normal">Público</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td><Link href={`/obra/${r.id}`} className="block truncate py-2 text-ink hover:underline">{r.title}</Link></td>
                      <td className="text-right font-bold tabular-nums text-accent">{dec(r.score)}</td>
                      <td className="text-right tabular-nums text-soft">{dec(r.public)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
