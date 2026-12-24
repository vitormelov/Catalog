"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { removeCustomImage, type CharacterUpdate } from "@/app/actions";
import { byRank, isRanked, RANKED_TIERS, tierName, TRASH } from "@/lib/tiers";
import { Model, Portrait } from "./CharImage";
import { TIER_STYLE, type HubCharacter } from "./types";

type Props = {
  characters: HubCharacter[];
  all: HubCharacter[];
  showTrash: boolean;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onUpdate: (id: number, u: CharacterUpdate & { customImage?: string | null }) => void;
  onTier: (ids: number[], tier: string | null) => void;
  onError: (msg: string) => void;
};

export function SelectScreen({ characters, all, showTrash, selectedId, onSelect, onUpdate, onTier, onError }: Props) {
  const [hoverId, setHoverId] = useState<number | null>(null);
  const selected = characters.find((c) => c.id === selectedId) ?? characters[0];
  const shown = characters.find((c) => c.id === hoverId) ?? selected;
  const isLocked = shown.id === selected.id;

  // no celular a grade rola de lado: traz o selecionado para a vista
  const gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const g = gridRef.current;
    const el = g?.querySelector('[aria-pressed="true"]');
    if (!g || !el) return;
    const a = el.getBoundingClientRect(), b = g.getBoundingClientRect();
    if (a.left < b.left || a.right > b.right) g.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }, [selected.id]);

  // posição geral, na ordem da tier list
  const rankOf = useMemo(() => {
    const ranked = all.filter((c) => isRanked(c.tier)).sort(byRank);
    return new Map(ranked.map((c, i) => [c.id, i + 1]));
  }, [all]);

  // no lixo ele some da grade (se o lixo estiver escondido), então passa para o próximo
  const setTier = (tier: string) => {
    if (tier === TRASH && !showTrash) {
      const i = characters.findIndex((c) => c.id === selected.id);
      const next = characters[i + 1] ?? characters[i - 1];
      if (next) onSelect(next.id);
      setHoverId(null);
    }
    onTier([selected.id], selected.tier === tier ? null : tier);
  };

  // setas trocam o personagem; S A B C D e X (lixo) definem o tier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, textarea, select")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toUpperCase();
      if (!e.repeat && (key === "X" || (RANKED_TIERS as readonly string[]).includes(key))) {
        setTier(key === "X" ? TRASH : key);
        return;
      }
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const i = characters.findIndex((c) => c.id === selected.id);
      const next = characters[(i + (e.key === "ArrowRight" ? 1 : -1) + characters.length) % characters.length];
      onSelect(next.id);
      setHoverId(null);
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="screen border-[10px] border-coal max-md:-mx-4 max-md:border-x-0">
      {/* Tela */}
      <div className="tone relative overflow-hidden border-b-4 border-sun md:min-h-[560px]">
        {shown.nameNative && (
          <p aria-hidden className="font-display pointer-events-none absolute left-3 top-4 hidden max-h-[520px] overflow-hidden text-5xl text-sun [writing-mode:vertical-rl] lg:block">
            {shown.nameNative}
          </p>
        )}
        <div className="relative grid grid-cols-[42%_minmax(0,1fr)] md:min-h-[560px] md:grid-cols-2">
          <div key={`m-${shown.id}`} className="anim-model flex items-center justify-center py-4 pl-4 md:py-6 md:pl-0 lg:pl-14">
            <Model c={shown} />
          </div>

          <div key={`i-${shown.id}`} className="screen flex flex-col justify-center gap-5 p-5 max-md:contents sm:p-7">
            <div className="flex flex-col justify-center gap-3 p-4 md:contents">
            <div>
              <h2 className="font-display text-2xl text-accent md:text-4xl [overflow-wrap:anywhere] lg:text-5xl">{shown.name}</h2>
              {shown.nameNative && <p className="text-soft lg:hidden">{shown.nameNative}</p>}
              <p className="mt-2 line-clamp-3 text-sm text-soft">{[...new Set(shown.obras.map((o) => o.title))].join(", ")}</p>
            </div>

            <dl className="grid grid-cols-2 border-y border-line">
              <Stat label="Tier" value={tierName(shown.tier)} className="text-accent" />
              <Stat label="Posição geral" value={rankOf.get(shown.id) ? `${rankOf.get(shown.id)}` : "—"} />
            </dl>
            </div>

            {isLocked ? (
              <Editor c={shown} onUpdate={onUpdate} setTier={setTier} onError={onError} />
            ) : (
              shown.note && <p className="text-sm italic text-soft max-md:hidden">“{shown.note}”</p>
            )}
          </div>
        </div>
      </div>

      {/* Grade de seleção */}
      <div ref={gridRef} className="gap-1.5 px-3 pt-5 max-md:grid max-md:grid-flow-col max-md:grid-rows-3 max-md:justify-start max-md:overflow-x-auto max-md:pb-3 md:flex md:flex-wrap md:justify-center" onPointerLeave={() => setHoverId(null)}>
        {characters.map((c) => {
          const active = c.id === selected.id;
          return (
            <button
              key={c.id}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHoverId(c.id)}
              onClick={() => {
                onSelect(c.id);
                setHoverId(null);
              }}
              aria-label={c.name}
              aria-pressed={active}
              className={`group relative aspect-[3/4] w-[74px] overflow-hidden border-[3px] transition-transform ${
 active ? "z-10 scale-110 border-sun" : "border-line hover:z-10 hover:border-white"
 }`}
            >
              <Portrait c={c} className={c.tier === TRASH ? "opacity-60 grayscale" : ""} />
              {active && <span className="label absolute left-0 top-0 bg-sun px-1 text-[13px] text-coal">P1</span>}
              {c.tier && <span className={`absolute right-0 top-0 px-1 text-[13px] font-bold ${TIER_STYLE[c.tier]}`}>{tierName(c.tier)}</span>}
              {c.customImage && <span className="absolute bottom-0 left-0 sticker px-1 text-[13px] text-soft" title="Tem imagem de corpo inteiro">✦</span>}
            </button>
          );
        })}
      </div>
      <p className="px-3 pb-4 pt-1 text-center text-sm text-soft md:hidden">Toque para selecionar. Deslize a grade para o lado para ver todos.</p>
      <p className="px-3 pb-5 pt-4 text-center text-sm text-soft max-md:hidden">Passe o mouse para ver, clique para selecionar e editar. Teclado: ← → trocam, S A B C D dão o tier, X joga no lixo.</p>
    </div>
  );
}

function Stat({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="py-2 pr-3">
      <dt className="text-sm text-soft">{label}</dt>
      <dd className={`font-display text-2xl ${className || "text-ink"}`}>{value}</dd>
    </div>
  );
}

function Editor({ c, onUpdate, setTier, onError }: { c: HubCharacter; onUpdate: Props["onUpdate"]; setTier: (t: string) => void; onError: (m: string) => void }) {
  const [note, setNote] = useState(c.note ?? "");
  const [more, setMore] = useState(false); // no celular, anotação e imagem ficam recolhidas
  const [link, setLink] = useState("");
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const send = async (body: BodyInit, json: boolean) => {
    setUploading(true);
    setImgError(null);
    try {
      const res = await fetch(`/api/personagens/${c.id}/imagem`, {
        method: "POST",
        body,
        headers: json ? { "Content-Type": "application/json" } : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falhou.");
      onUpdate(c.id, { customImage: data.customImage });
      setLink("");
    } catch (e) {
      setImgError(e instanceof Error ? e.message : "Não deu para salvar a imagem.");
    } finally {
      setUploading(false);
    }
  };

  const search = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${c.name} ${c.obras[0]?.title ?? ""} full body render png`)}`;

  return (
    <div className="space-y-4 max-md:col-span-2 max-md:border-t max-md:border-line max-md:bg-night max-md:p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 max-md:flex-1">
          {RANKED_TIERS.map((t) => (
            <button
              key={t}
              onClick={() => setTier(t)}
              className={`h-11 w-11 text-lg max-md:w-auto max-md:flex-1 font-bold transition ${c.tier === t ? TIER_STYLE[t] : "border border-line text-soft hover:text-ink"}`}
              aria-pressed={c.tier === t}
              aria-label={`Tier ${t}`}
            >
              {t}
            </button>
          ))}
        </div>
        <button onClick={() => setTier(TRASH)} title="Personagem sem importância" aria-pressed={c.tier === TRASH} className={`h-11 border px-3 text-sm font-bold ${c.tier === TRASH ? "border-white bg-white text-coal" : "border-line text-soft hover:border-ink hover:text-ink"}`}>
          {c.tier === TRASH ? "Tirar do lixo" : "Lixo"}
        </button>
        <button
          onClick={() => onUpdate(c.id, { favorite: !c.favorite })}
          className={`chip md:ml-auto ${c.favorite ? "border-accent text-accent" : "border-line text-faint hover:text-soft"}`}
        >
          {c.favorite ? "♥ Favorito" : "♡ Favoritar"}
        </button>
        <button onClick={() => setMore(!more)} aria-expanded={more} className="ml-auto text-sm text-soft underline md:hidden">
          {more ? "Fechar anotação e imagem" : c.note ? "Ver anotação e imagem" : "Anotar ou trocar a imagem"}
        </button>
      </div>
      <textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== (c.note ?? "") && onUpdate(c.id, { note })}
        placeholder="Por que esse personagem é bom (ou não)"
        className={`w-full resize-none border border-line bg-mark px-3 py-2 text-sm text-ink ${more ? "" : "max-md:hidden"}`}
      />
      <div className={`space-y-1.5 ${more ? "" : "max-md:hidden"}`}>
        <p className="text-[13px] text-faint">
          Imagem de corpo inteiro (PNG sem fundo fica melhor) ·{" "}
          <a href={search} target="_blank" rel="noreferrer" className="text-accent hover:text-accent">
            procurar no Google ↗
          </a>
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Cole o link da imagem"
            className="min-w-0 flex-1 max-sm:basis-full border border-line bg-mark px-2 py-1 text-sm text-ink"
          />
          <button
            disabled={uploading}
            onClick={() => (link.trim() ? send(JSON.stringify({ url: link.trim() }), true) : setImgError("Cole um link primeiro."))}
            className="border border-line px-2 py-1 text-sm text-ink hover:border-accent disabled:opacity-50"
          >
            Usar link
          </button>
          <button
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="border border-line px-2 py-1 text-sm text-ink hover:border-accent disabled:opacity-50"
          >
            {uploading ? "Enviando…" : "Enviar arquivo"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const fd = new FormData();
              fd.append("file", f);
              void send(fd, false);
              e.target.value = "";
            }}
          />
        </div>
        {imgError && <p className="text-sm text-danger">{imgError}</p>}
        {c.customImage && (
          <button
            onClick={async () => {
              try {
                await removeCustomImage(c.id);
                onUpdate(c.id, { customImage: null });
              } catch {
                onError("Não deu para remover a imagem.");
              }
            }}
            className="text-[13px] text-faint hover:text-danger"
          >
            Remover imagem e voltar ao retrato
          </button>
        )}
      </div>
    </div>
  );
}
