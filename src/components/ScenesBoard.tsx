"use client";

/* eslint-disable @next/next/no-img-element */
import { useState, useTransition } from "react";
import { createScene, deleteScene, updateScene, type SceneInput } from "@/app/actions";
import { stampToSeconds, youtubeThumb } from "@/lib/youtube";

export type SceneCard = {
  id: number;
  mediaId: number;
  mediaTitle: string;
  mediaType: string;
  title: string;
  episode: number | null;
  timestamp: string | null;
  /** imagem da obra, para as cenas sem vídeo */
  cover: string | null;
  youtubeId: string | null;
  description: string | null;
};

type Obra = { id: number; title: string; type: string };

const sceneImage = (s: SceneCard) => (s.youtubeId ? youtubeThumb(s.youtubeId) : s.cover);
const sceneWhere = (s: Pick<SceneCard, "mediaType" | "episode" | "timestamp">) =>
  [s.episode != null ? `${s.mediaType === "ANIME" ? "ep" : "cap"} ${s.episode}` : null, s.timestamp].filter(Boolean).join(" · ");

export function ScenesBoard({ scenes, obras }: { scenes: SceneCard[]; obras: Obra[] }) {
  const [obra, setObra] = useState<number | null>(null);
  const [form, setForm] = useState<"new" | SceneCard | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  const list = obra ? scenes.filter((s) => s.mediaId === obra) : scenes;

  const open = list.find((s) => s.id === openId) ?? null;
  const obrasWithScenes = obras.filter((o) => scenes.some((s) => s.mediaId === o.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Cenas</h1>
          <p className="mt-2 text-soft">Os momentos que você quer guardar, com o vídeo no minuto certo.</p>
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
            {open.description && <p className="whitespace-pre-line text-sm leading-relaxed text-soft">{open.description}</p>}
            <button onClick={() => setForm(open)} className="text-sm text-soft hover:text-ink">Editar cena</button>
          </div>
        </div>
      )}

      {scenes.length === 0 && !form ? (
        <div className="border border-dashed border-line p-12 text-center">
          <p className="text-lg text-ink">Guarde sua primeira cena</p>
          <p className="mt-1 text-sm text-faint">Em que episódio foi, por que marcou e, se quiser, o link do YouTube.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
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
    youtube: initial?.youtubeId ? `https://youtu.be/${initial.youtubeId}` : "",
    description: initial?.description ?? "",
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
      <textarea rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="Por que essa cena marcou" className={`${field} w-full resize-y`} />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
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
