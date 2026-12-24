"use client";

/* eslint-disable @next/next/no-img-element */
import { useMemo, useState, useTransition } from "react";
import { createScene, deleteScene, rateScene, updateScene, type SceneInput } from "@/app/actions";
import { scoreColor } from "@/lib/labels";
import { stampToSeconds, youtubeThumb } from "@/lib/youtube";
import { ImagePicker } from "./ImagePicker";
import { ScoreSelect } from "./ScoreSelect";

export type SceneCard = {
  id: number;
  mediaId: number;
  mediaTitle: string;
  mediaType: string;
  title: string;
  episode: number | null;
  timestamp: string | null;
  image: string | null;
  youtubeId: string | null;
  description: string | null;
  score: number | null;
};

type Obra = { id: number; title: string; type: string };

export const sceneImage = (s: Pick<SceneCard, "image" | "youtubeId">) => s.image ?? (s.youtubeId ? youtubeThumb(s.youtubeId) : null);
export const sceneWhere = (s: Pick<SceneCard, "mediaType" | "episode" | "timestamp">) =>
  [s.episode != null ? `${s.mediaType === "ANIME" ? "ep" : "cap"} ${s.episode}` : null, s.timestamp].filter(Boolean).join(" · ");

export function ScenesBoard({ scenes, obras, initialObra, openNew }: { scenes: SceneCard[]; obras: Obra[]; initialObra: number | null; openNew: boolean }) {
  const [obra, setObra] = useState<number | null>(initialObra);
  const [sort, setSort] = useState<"nota" | "recentes">("nota");
  const [form, setForm] = useState<"new" | SceneCard | null>(openNew ? "new" : null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [scoreOverride, setScoreOverride] = useState<Record<number, number | null>>({});

  const list = useMemo(() => {
    let l = scenes.map((s) => (s.id in scoreOverride ? { ...s, score: scoreOverride[s.id] } : s));
    if (obra) l = l.filter((s) => s.mediaId === obra);
    if (sort === "nota") l = [...l].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    return l;
  }, [scenes, obra, sort, scoreOverride]);

  const open = list.find((s) => s.id === openId) ?? null;
  const obrasWithScenes = obras.filter((o) => scenes.some((s) => s.mediaId === o.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Cenas</h1>
          <p className="mt-2 text-soft">Os momentos que você quer guardar, com print ou vídeo.</p>
        </div>
        <button
          onClick={() => setForm("new")}
          disabled={obras.length === 0}
          className="btn px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
          title={obras.length === 0 ? "Adicione uma obra à biblioteca primeiro" : undefined}
        >
          Nova cena
        </button>
      </div>

      {form && (
        <SceneForm
          key={form === "new" ? "new" : form.id}
          obras={obras}
          initial={form === "new" ? null : form}
          defaultObra={obra ?? obras[0]?.id ?? null}
          onDone={(id) => {
            setForm(null);
            if (id) setOpenId(id);
          }}
        />
      )}

      {scenes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={obra ?? ""}
            onChange={(e) => setObra(e.target.value ? Number(e.target.value) : null)}
            aria-label="Filtrar por obra"
            className="border border-line bg-hole px-3 py-1.5 text-sm text-ink"
          >
            <option value="">Todas as obras</option>
            {obrasWithScenes.map((o) => (
              <option key={o.id} value={o.id}>{o.title}</option>
            ))}
          </select>
          <span className="ml-auto flex items-center gap-3 text-sm sm:gap-2 text-faint">
            Ordenar:
            <button onClick={() => setSort("nota")} className={sort === "nota" ? "text-accent" : "hover:text-ink"}>nota</button>
            <button onClick={() => setSort("recentes")} className={sort === "recentes" ? "text-accent" : "hover:text-ink"}>recentes</button>
          </span>
        </div>
      )}

      {open && (
        <div className="grid gap-5 paper p-4 lg:grid-cols-[3fr_2fr]">
          <div className="overflow-hidden bg-black">
            {open.youtubeId ? (
              <iframe
                className="aspect-video w-full"
                src={`https://www.youtube-nocookie.com/embed/${open.youtubeId}?start=${stampToSeconds(open.timestamp) ?? 0}`}
                title={open.title}
                allow="encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : sceneImage(open) ? (
              <img src={sceneImage(open)!} alt={open.title} className="max-h-[480px] w-full object-contain" />
            ) : (
              <div className="flex aspect-video items-center justify-center text-sm text-faint">Sem imagem</div>
            )}
          </div>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-accent">{open.mediaTitle}{sceneWhere(open) && ` · ${sceneWhere(open)}`}</p>
                <h2 className="font-display text-2xl">{open.title}</h2>
              </div>
              <button onClick={() => setOpenId(null)} aria-label="Fechar" className="text-xl leading-none text-faint hover:text-ink">×</button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-soft">Sua nota</span>
              <ScoreSelect
                value={open.score}
                label={`Nota da cena ${open.title}`}
                onChange={(v) => {
                  setScoreOverride((o) => ({ ...o, [open.id]: v }));
                  void rateScene(open.id, v);
                }}
              />
            </div>
            {open.description && <p className="whitespace-pre-line text-sm leading-relaxed text-soft">{open.description}</p>}
            {open.image && open.youtubeId && <img src={open.image} alt="" className="max-h-40 border border-line" />}
            <button onClick={() => setForm(open)} className="text-sm text-soft hover:text-ink">Editar cena</button>
          </div>
        </div>
      )}

      {scenes.length === 0 && !form ? (
        <div className="border border-dashed border-line p-12 text-center">
          <p className="text-lg text-ink">Guarde sua primeira cena</p>
          <p className="mt-1 text-sm text-faint">Um print, um link do YouTube no minuto certo, e por que ela marcou.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s, i) => (
            <button
              key={s.id}
              onClick={() => {
                setOpenId(s.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`paper group overflow-hidden text-left ${openId === s.id ? "outline-4 outline-sun" : ""}`}
            >
              <div className="relative aspect-video bg-hole">
                {sceneImage(s) && <img src={sceneImage(s)!} alt="" loading="lazy" className="h-full w-full object-cover" />}
                {sort === "nota" && s.score != null && (
                  <span className="font-display absolute left-2 top-2 sticker px-2 text-lg text-ink">{i + 1}</span>
                )}
                {s.score != null && (
                  <span className={`absolute right-2 top-2 sticker px-2 py-0.5 text-sm font-semibold ${scoreColor(s.score)}`}>{s.score.toFixed(1).replace(".", ",")}</span>
                )}
                {s.youtubeId && <span className="absolute bottom-2 right-2 bg-brick px-1.5 text-[13px] font-bold text-white">▶ vídeo</span>}
              </div>
              <div className="p-3">
                <p className="truncate font-semibold text-ink group-hover:underline">{s.title}</p>
                <p className="truncate text-sm text-faint">{s.mediaTitle}{sceneWhere(s) && ` · ${sceneWhere(s)}`}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SceneForm({ obras, initial, defaultObra, onDone }: { obras: Obra[]; initial: SceneCard | null; defaultObra: number | null; onDone: (id?: number) => void }) {
  const [v, setV] = useState({
    mediaId: initial?.mediaId ?? defaultObra ?? 0,
    title: initial?.title ?? "",
    episode: initial?.episode != null ? String(initial.episode) : "",
    timestamp: initial?.timestamp ?? "",
    image: initial?.image ?? null,
    youtube: initial?.youtubeId ? `https://youtu.be/${initial.youtubeId}` : "",
    description: initial?.description ?? "",
    score: initial?.score ?? null,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const media = obras.find((o) => o.id === v.mediaId);
  const field = "border border-line px-3 py-2 text-sm text-ink";

  const submit = () => {
    if (!v.mediaId) return setError("Escolha a obra.");
    if (!v.title.trim()) return setError("Dê um nome à cena.");
    const input: SceneInput = { ...v, episode: v.episode ? Number(v.episode) : null };
    start(async () => {
      try {
        if (initial) {
          await updateScene(initial.id, input);
          onDone(initial.id);
        } else {
          onDone(await createScene(input));
        }
      } catch (e) {
        setError(e instanceof Error && e.message.length < 80 ? e.message : "Não deu para salvar. Tente de novo.");
      }
    });
  };

  return (
    <div className="space-y-3 paper border-t-[6px] border-brick p-4">
      <div className="grid gap-3 sm:grid-cols-[2fr_3fr]">
        <select value={v.mediaId} onChange={(e) => setV({ ...v, mediaId: Number(e.target.value) })} aria-label="Obra" className={field}>
          {obras.map((o) => (
            <option key={o.id} value={o.id}>{o.title}</option>
          ))}
        </select>
        <input value={v.title} onChange={(e) => { setV({ ...v, title: e.target.value }); setError(null); }} placeholder="Nome da cena: Himmel e o anel" aria-label="Nome da cena" className={field} autoFocus />
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="space-y-1">
          <span className="text-sm text-soft">{media?.type === "MANGA" ? "Capítulo" : "Episódio"}</span>
          <input type="number" min={1} value={v.episode} onChange={(e) => setV({ ...v, episode: e.target.value })} className={`${field} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="text-sm text-soft">Tempo (opcional)</span>
          <input value={v.timestamp} onChange={(e) => setV({ ...v, timestamp: e.target.value })} placeholder="12:34" className={`${field} w-full`} />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span className="text-sm text-soft">Link do YouTube (opcional)</span>
          <input value={v.youtube} onChange={(e) => setV({ ...v, youtube: e.target.value })} placeholder="https://youtu.be/…?t=754" className={`${field} w-full`} />
        </label>
      </div>
      <div className="space-y-1">
        <span className="text-sm text-soft">Print da cena</span>
        <ImagePicker value={v.image} onChange={(image) => setV({ ...v, image })} />
      </div>
      <textarea rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="Por que essa cena marcou" className={`${field} w-full resize-y`} />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
        <ScoreSelect value={v.score} onChange={(score) => setV({ ...v, score })} label="Nota da cena" className="py-1.5" />
        <button onClick={submit} disabled={pending} className="btn px-4 py-1.5 text-sm font-semibold disabled:opacity-60">
          {pending ? "Salvando…" : initial ? "Salvar" : "Guardar cena"}
        </button>
        <button onClick={() => onDone()} className="text-sm text-soft hover:text-ink">Cancelar</button>
        {initial && (
          <button
            onClick={() => {
              if (confirm(`Apagar a cena "${initial.title}"?`)) start(async () => { await deleteScene(initial.id); onDone(); });
            }}
            className="ml-auto text-sm text-faint hover:text-danger"
          >
            Apagar cena
          </button>
        )}
      </div>
    </div>
  );
}
