"use client";

import { ScrollRow } from "./ScrollRow";
import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { addEpisodes, createArc, deleteArc, rateEpisode, syncEpisodes, updateArc, updateEpisodeNote, type ArcInput } from "@/app/actions";
import { arcFinal, arcStats, type ArcLike } from "@/lib/arcs";
import { scoreColor } from "@/lib/labels";
import { ScoreChart } from "./ScoreChart";
import { ScoreSelect } from "./ScoreSelect";

export type TrackerEpisode = {
  id: number;
  number: number;
  title: string | null;
  filler: boolean;
  recap: boolean;
  malScore: number | null;
  thumbnail: string | null;
  score: number | null;
  note: string | null;
};

export type TrackerArc = ArcLike & { description: string | null };

type Props = {
  mediaId: number;
  type: string;
  totalEpisodes: number | null;
  totalChapters: number | null;
  episodes: TrackerEpisode[];
  arcs: TrackerArc[];
  syncedAt: string | null;
};

const PAGE = 50;

export function ObraTracker({ mediaId, type, totalEpisodes, totalChapters, episodes: serverEps, arcs, syncedAt }: Props) {
  const anime = type === "ANIME";
  const unit = anime ? "Episódios" : "Capítulos";
  const [overrides, setOverrides] = useState<Record<number, number | null>>({});
  const [errors, setErrors] = useState<string | null>(null);

  const episodes = useMemo(
    () => serverEps.map((e) => (e.id in overrides ? { ...e, score: overrides[e.id] } : e)),
    [serverEps, overrides],
  );

  const rate = async (ep: TrackerEpisode, score: number | null) => {
    setOverrides((o) => ({ ...o, [ep.id]: score }));
    try {
      await rateEpisode(ep.id, score);
    } catch {
      setOverrides((o) => ({ ...o, [ep.id]: ep.score }));
      setErrors(`Não deu para salvar a nota do episódio ${ep.number}.`);
    }
  };

  const sortedArcs = [...arcs].sort((a, b) => a.start - b.start);

  return (
    <div className="space-y-8">
      {errors && (
        <p className="border border-danger bg-mark px-3 py-2 text-sm text-danger">
          {errors} <button className="ml-2 underline" onClick={() => setErrors(null)}>Fechar</button>
        </p>
      )}
      {anime && (
        <EpisodesSection
          mediaId={mediaId}
          episodes={episodes}
          arcs={sortedArcs}
          totalEpisodes={totalEpisodes}
          syncedAt={syncedAt}
          onRate={rate}
        />
      )}
      <ArcsSection mediaId={mediaId} anime={anime} unit={unit} arcs={sortedArcs} episodes={episodes} max={anime ? totalEpisodes : totalChapters} />
    </div>
  );
}

// ---------------- Episódios ----------------

function EpisodesSection({
  mediaId,
  episodes,
  arcs,
  totalEpisodes,
  syncedAt,
  onRate,
}: {
  mediaId: number;
  episodes: TrackerEpisode[];
  arcs: TrackerArc[];
  totalEpisodes: number | null;
  syncedAt: string | null;
  onRate: (ep: TrackerEpisode, s: number | null) => void;
}) {
  const [syncing, startSync] = useTransition();
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [arcFilter, setArcFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<"ordem" | "nota">("ordem");
  const [page, setPage] = useState(0);
  const [manualCount, setManualCount] = useState("");

  const rated = episodes.filter((e) => e.score != null);
  const avg = rated.length ? rated.reduce((s, e) => s + (e.score ?? 0), 0) / rated.length : null;
  const top = [...rated].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.number - b.number).slice(0, 10);

  const doSync = () =>
    startSync(async () => {
      setSyncMsg(null);
      try {
        const r = await syncEpisodes(mediaId);
        const src = r.sources.length ? `fonte: ${r.sources.map((s) => (s === "jikan" ? "MyAnimeList" : "Kitsu")).join(" + ")}` : "nenhuma API respondeu, lista criada pelo total de episódios";
        setSyncMsg(r.count ? `${r.count} episódios (${src}).` : "Nenhum episódio encontrado. Adicione manualmente abaixo.");
      } catch {
        setSyncMsg("Não deu para buscar os episódios agora. Tente de novo em alguns segundos.");
      }
    });

  let list = episodes;
  const activeArc = arcs.find((a) => a.id === arcFilter);
  if (activeArc) list = list.filter((e) => e.number >= activeArc.start && e.number <= activeArc.end);
  if (sort === "nota") list = [...list].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.number - b.number);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const safePage = Math.min(page, pages - 1);
  const visible = list.slice(safePage * PAGE, safePage * PAGE + PAGE);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Episódios</h2>
          <p className="mt-1 text-soft">
            {episodes.length ? (
              <>
                {rated.length} de {episodes.length} com nota
                {avg != null && (
                  <>
                    {", média "}<span className={scoreColor(avg)}>{avg.toFixed(2).replace(".", ",")}</span>
                  </>
                )}
              </>
            ) : (
              "Importe a lista para dar nota a cada episódio."
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {syncMsg && <span className="text-sm text-soft">{syncMsg}</span>}
          <button
            onClick={doSync}
            disabled={syncing}
            className="border border-line px-3 py-1.5 text-sm text-ink hover:border-accent disabled:opacity-60"
            title={syncedAt ? `Última atualização: ${new Date(syncedAt).toLocaleString("pt-BR")}` : undefined}
          >
            {syncing ? "Buscando… (pode levar alguns segundos)" : episodes.length ? "Atualizar lista" : "Importar episódios"}
          </button>
        </div>
      </div>

      {episodes.length === 0 && !syncing && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-faint">
          Ou crie manualmente:
          <input
            type="number"
            min={1}
            value={manualCount}
            onChange={(e) => setManualCount(e.target.value)}
            placeholder={totalEpisodes ? String(totalEpisodes) : "24"}
            className="w-20 border border-line px-2 py-1 text-ink"
          />
          <button
            onClick={() => startSync(() => addEpisodes(mediaId, Number(manualCount || totalEpisodes || 0)))}
            className="border border-line px-3 py-1 text-ink hover:border-accent"
          >
            Criar episódios
          </button>
        </div>
      )}

      {episodes.length > 0 && (
        <>
          <div className="paper p-4">
            <ScoreChart episodes={episodes} arcs={arcs} />
          </div>

          {top.length > 0 && (
            <div>
              <h3 className="mb-3 text-lg font-bold text-ink">Seus melhores episódios</h3>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {top.map((e, i) => (
                  <div key={e.id} className="w-44 shrink-0">
                    <div className="relative aspect-video overflow-hidden border border-line bg-hole">
                      {e.thumbnail && <Image src={e.thumbnail} alt="" fill sizes="176px" className="object-cover" />}
                      <span className="absolute left-1.5 top-1.5 sticker px-1.5 text-sm font-semibold text-ink">{i + 1}</span>
                      <span className={`absolute right-1.5 top-1.5 sticker px-1.5 text-sm font-semibold ${scoreColor(e.score)}`}>{e.score!.toFixed(1).replace(".", ",")}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-soft">
                      <span className="text-faint">Ep {e.number}</span> {e.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <ScrollRow className="max-sm:w-full sm:flex-wrap">
            <Chip active={arcFilter == null} onClick={() => { setArcFilter(null); setPage(0); }}>Todos</Chip>
            {arcs.map((a) => (
              <Chip key={a.id} active={arcFilter === a.id} onClick={() => { setArcFilter(a.id); setPage(0); }}>
                {a.name}
              </Chip>
            ))}
            </ScrollRow>
            <span className="ml-auto flex items-center gap-3 sm:gap-2 text-sm text-faint">
              Ordenar:
              <button onClick={() => setSort("ordem")} className={sort === "ordem" ? "text-accent" : "hover:text-ink"}>número</button>
              <button onClick={() => setSort("nota")} className={sort === "nota" ? "text-accent" : "hover:text-ink"}>nota</button>
            </span>
          </div>

          <ul className="paper divide-y divide-line">
            {visible.map((e) => (
              <EpisodeRow key={e.id} ep={e} onRate={onRate} />
            ))}
          </ul>

          {pages > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm text-soft">
              <button disabled={safePage === 0} onClick={() => setPage(safePage - 1)} className="border border-line px-3 py-1 hover:border-ink disabled:opacity-40">Anterior</button>
              <span>
                {safePage * PAGE + 1}–{Math.min(list.length, (safePage + 1) * PAGE)} de {list.length}
              </span>
              <button disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)} className="border border-line px-3 py-1 hover:border-ink disabled:opacity-40">Próxima</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function EpisodeRow({ ep, onRate }: { ep: TrackerEpisode; onRate: (ep: TrackerEpisode, s: number | null) => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(ep.note ?? "");
  const [savingNote, startNote] = useTransition();
  return (
    <li>
      <div className="flex items-center gap-3 px-3 py-2">
        <span className="w-7 shrink-0 text-right sm:w-10 text-sm tabular-nums text-faint">{ep.number}</span>
        <div className="relative hidden h-10 w-[72px] shrink-0 overflow-hidden bg-hole sm:block">
          {ep.thumbnail && <Image src={ep.thumbnail} alt="" fill sizes="72px" className="object-cover" />}
        </div>
        <button onClick={() => setOpen(!open)} className="min-w-0 flex-1 text-left">
          <p className="line-clamp-2 text-sm text-ink sm:line-clamp-1">{ep.title ?? `Episódio ${ep.number}`}</p>
          <p className="flex gap-2 text-[13px] text-faint">
            {ep.filler && <span className="text-accent">filler</span>}
            {ep.recap && <span className="text-accent">recap</span>}
            {ep.malScore != null && <span>MAL {(ep.malScore * 2).toFixed(1).replace(".", ",")}</span>}
            {ep.note && <span className="truncate text-soft">“{ep.note}”</span>}
          </p>
        </button>
        <ScoreSelect value={ep.score} onChange={(v) => onRate(ep, v)} label={`Nota do episódio ${ep.number}`} />
      </div>
      {open && (
        <div className="flex gap-2 px-3 pb-3 sm:pl-16">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Comentário sobre o episódio"
            className="min-w-0 flex-1 border border-line px-2 py-1 text-sm text-ink"
          />
          <button
            onClick={() => startNote(() => updateEpisodeNote(ep.id, note))}
            className="border border-line px-3 py-1 text-sm text-ink hover:border-accent"
          >
            {savingNote ? "Salvando…" : "Salvar"}
          </button>
        </div>
      )}
    </li>
  );
}

// ---------------- Arcos ----------------

const emptyArc: ArcInput = { name: "", start: 1, end: 1, score: null, description: "" };

function ArcsSection({
  mediaId,
  anime,
  unit,
  arcs,
  episodes,
  max,
}: {
  mediaId: number;
  anime: boolean;
  unit: string;
  arcs: TrackerArc[];
  episodes: TrackerEpisode[];
  max: number | null;
}) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [sort, setSort] = useState<"ordem" | "nota">("ordem");

  const rows = arcs.map((a) => {
    const st = arcStats(a, episodes);
    return { arc: a, ...st, final: arcFinal(a.score, st.avg) };
  });
  if (sort === "nota") rows.sort((a, b) => (b.final ?? -1) - (a.final ?? -1));

  const nextStart = arcs.length ? Math.max(...arcs.map((a) => a.end)) + 1 : 1;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Arcos</h2>
          <p className="mt-1 text-soft">
            {anime ? "Defina o intervalo de episódios; a média sai das notas dos episódios." : "Defina o intervalo de capítulos e dê sua nota."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {arcs.length > 1 && (
            <span className="flex items-center gap-3 text-sm text-faint sm:gap-2">
              Ordenar:
              <button onClick={() => setSort("ordem")} className={sort === "ordem" ? "text-accent" : "hover:text-ink"}>história</button>
              <button onClick={() => setSort("nota")} className={sort === "nota" ? "text-accent" : "hover:text-ink"}>nota</button>
            </span>
          )}
          <button onClick={() => setEditing("new")} className="btn px-3 py-1.5 text-sm font-semibold">
            Novo arco
          </button>
        </div>
      </div>

      {editing === "new" && (
        <ArcForm
          unit={unit}
          max={max}
          initial={{ ...emptyArc, start: nextStart, end: max ? Math.min(max, nextStart) : nextStart }}
          onCancel={() => setEditing(null)}
          onSave={async (v) => {
            await createArc(mediaId, v);
            setEditing(null);
          }}
        />
      )}

      {rows.length === 0 && editing !== "new" && <p className="text-sm text-faint">Nenhum arco ainda.</p>}

      <ul className="space-y-2">
        {rows.map(({ arc, avg, rated, total, final }, i) =>
          editing === arc.id ? (
            <li key={arc.id}>
              <ArcForm
                unit={unit}
                max={max}
                initial={{ name: arc.name, start: arc.start, end: arc.end, score: arc.score, description: arc.description ?? "" }}
                onCancel={() => setEditing(null)}
                onSave={async (v) => {
                  await updateArc(arc.id, v);
                  setEditing(null);
                }}
                onDelete={async () => {
                  if (confirm(`Apagar o arco "${arc.name}"? As notas dos episódios continuam.`)) {
                    await deleteArc(arc.id);
                    setEditing(null);
                  }
                }}
              />
            </li>
          ) : (
            <li key={arc.id} className="flex items-center gap-3 paper px-3 py-3 sm:gap-4 sm:px-4">
              {sort === "nota" && <span className="w-6 text-sm font-semibold text-faint">{i + 1}</span>}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold text-ink">{arc.name}</p>
                <p className="text-sm text-faint">
                  {anime ? "Eps" : "Caps"} {arc.start}–{arc.end} · {total} {anime ? "episódios" : "capítulos"}
                  {anime && ` · ${rated} com nota`}
                </p>
                {arc.description && <p className="mt-1 line-clamp-2 text-sm text-soft">{arc.description}</p>}
              </div>
              {anime && (
                <div className="text-right">
                  <p className="text-[13px] text-faint">Média eps</p>
                  <p className={`text-sm font-semibold ${scoreColor(avg)}`}>{avg != null ? avg.toFixed(2).replace(".", ",") : "—"}</p>
                </div>
              )}
              <div className="text-right">
                <p className="text-[13px] text-faint">{arc.score != null ? "Sua nota" : "Nota"}</p>
                <p className={`text-xl font-semibold ${scoreColor(final)}`}>{final != null ? final.toFixed(arc.score != null ? 1 : 2).replace(".", ",") : "—"}</p>
              </div>
              <button onClick={() => setEditing(arc.id)} className="text-sm text-faint hover:text-ink">Editar</button>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function ArcForm({
  unit,
  max,
  initial,
  onSave,
  onCancel,
  onDelete,
}: {
  unit: string;
  max: number | null;
  initial: ArcInput;
  onSave: (v: ArcInput) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const field = "border border-line px-3 py-2 text-sm text-ink";

  const submit = () => {
    if (!v.name.trim()) return setError("Dê um nome ao arco.");
    if (v.end < v.start) return setError("O fim precisa vir depois do início.");
    setError(null);
    start(async () => {
      try {
        await onSave(v);
      } catch {
        setError("Não deu para salvar. Tente de novo.");
      }
    });
  };

  return (
    <div className="space-y-3 paper border-t-[6px] border-brick p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <input
          autoFocus
          value={v.name}
          onChange={(e) => { setV({ ...v, name: e.target.value }); setError(null); }}
          placeholder="Marineford"
          className={field}
          aria-label="Nome do arco"
        />
        <label className="flex items-center gap-2 text-sm text-soft">
          {unit} de
          <input type="number" min={1} max={max ?? undefined} value={v.start} onChange={(e) => setV({ ...v, start: Number(e.target.value) })} className={`${field} w-24`} />
        </label>
        <label className="flex items-center gap-2 text-sm text-soft">
          até
          <input type="number" min={1} max={max ?? undefined} value={v.end} onChange={(e) => setV({ ...v, end: Number(e.target.value) })} className={`${field} w-24`} />
        </label>
        <label className="flex items-center gap-2 text-sm text-soft">
          Nota
          <ScoreSelect value={v.score} onChange={(s) => setV({ ...v, score: s })} label="Sua nota do arco" className="py-2" />
        </label>
      </div>
      <textarea
        rows={2}
        value={v.description}
        onChange={(e) => setV({ ...v, description: e.target.value })}
        placeholder="O que marcou nesse arco"
        className={`${field} w-full resize-y`}
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
        <button onClick={submit} disabled={pending} className="btn px-4 py-1.5 text-sm font-semibold disabled:opacity-60">
          {pending ? "Salvando…" : "Salvar arco"}
        </button>
        <button onClick={onCancel} className="text-sm text-soft hover:text-ink">Cancelar</button>
        {onDelete && (
          <button onClick={() => start(onDelete)} className="ml-auto text-sm text-faint hover:text-danger">Apagar arco</button>
        )}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`chip ${
 active ? "chip-on" : ""
 }`}
    >
      {children}
    </button>
  );
}
