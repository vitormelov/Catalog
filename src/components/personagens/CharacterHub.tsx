"use client";

import { useMemo, useState, useTransition } from "react";
import { importMissingCharacters, placeCharacters, updateCharacter, type CharacterUpdate } from "@/app/actions";
import { TRASH } from "@/lib/tiers";
import type { HubCharacter } from "./types";
import { SelectScreen } from "./SelectScreen";
import { RankingView } from "./RankingView";
import { TierBoard } from "../tiers/TierBoard";
import { useTiers } from "../tiers/useTiers";
import { X1 } from "../tiers/X1";

const TYPES = [
  ["MANGA", "Mangás"],
  ["ANIME", "Animes"],
] as const;
type ObraType = (typeof TYPES)[number][0];
type Role = "" | "MAIN" | "SUPPORTING";
type Gender = "" | "Male" | "Female" | "none";
type Mode = "selecao" | "ranking" | "tier";

type Props = {
  characters: HubCharacter[];
  pendingObras: number;
  /** `selecao` é a página Personagens; os outros dois aparecem em Rankings */
  mode: Mode;
  initialObra?: number | null;
};

export function CharacterHub({ characters: serverChars, pendingObras, mode, initialObra = null }: Props) {
  const [obra, setObra] = useState<number | null>(initialObra);
  // abre em mangás; vindo de uma obra, no tipo dela
  const [type, setType] = useState<ObraType>(() => {
    const obras = serverChars.flatMap((c) => c.obras);
    const from = obras.find((o) => o.id === initialObra)?.type;
    return from === "ANIME" || (!from && !obras.some((o) => o.type === "MANGA")) ? "ANIME" : "MANGA";
  });
  const [role, setRole] = useState<Role>("");
  const [gender, setGender] = useState<Gender>("");
  const [q, setQ] = useState("");
  const [overrides, setOverrides] = useState<Record<number, Partial<HubCharacter>>>({});
  const [error, setError] = useState<string | null>(null);
  const [importing, startImport] = useTransition();
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [duel, setDuel] = useState<{ tier: string; id?: number } | null>(null);

  const edited = useMemo(() => serverChars.map((c) => (overrides[c.id] ? { ...c, ...overrides[c.id] } : c)), [serverChars, overrides]);
  const { items: characters, place, arrange, toast } = useTiers(edited, {
    save: placeCharacters,
    plural: "personagens",
    filtering: (all) => !!(obra || role || gender || q.trim()) || !all.every((c) => c.obras.some((o) => o.type === type)),
    onError: setError,
    onDuel: mode === "tier" ? (id, tier) => openDuel(tier, id) : undefined,
  });
  const openDuel = (tier: string, id?: number) => {
    setDuel({ tier, id });
    window.scrollTo({ top: 0 });
  };

  /** Só as obras do tipo escolhido contam: título, papel e contagem saem delas */
  const ofType = useMemo(() => characters.map((c) => ({ ...c, obras: c.obras.filter((o) => o.type === type) })).filter((c) => c.obras.length), [characters, type]);

  const obras = useMemo(() => {
    const m = new Map<number, { id: number; title: string; count: number }>();
    for (const c of ofType) for (const o of c.obras) m.set(o.id, { id: o.id, title: o.title, count: (m.get(o.id)?.count ?? 0) + 1 });
    return [...m.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [ofType]);

  const matching = useMemo(() => {
    const term = q.trim().toLowerCase();
    return ofType.filter((c) => {
      const obrasIn = obra ? c.obras.filter((o) => o.id === obra) : c.obras;
      if (!obrasIn.length) return false;
      // quem é principal em pelo menos uma das obras conta como principal
      if (role && obrasIn.some((o) => o.role === "MAIN") !== (role === "MAIN")) return false;
      if (gender && (gender === "none" ? c.gender === "Male" || c.gender === "Female" : c.gender !== gender)) return false;
      if (term && !c.name.toLowerCase().includes(term) && !(c.nameNative ?? "").includes(term)) return false;
      return true;
    });
  }, [ofType, obra, role, gender, q]);

  // o lixo só aparece com o botão ligado, e sempre no fim; no ranking, nunca
  const filtered = useMemo(() => {
    const kept = matching.filter((c) => c.tier !== TRASH);
    return showTrash && mode === "selecao" ? [...kept, ...matching.filter((c) => c.tier === TRASH)] : kept;
  }, [matching, showTrash, mode]);
  const trashCount = ofType.filter((c) => c.tier === TRASH).length;

  /** Atualiza na tela na hora e salva em segundo plano */
  const update = async (id: number, u: CharacterUpdate & { customImage?: string | null }) => {
    setOverrides((o) => ({ ...o, [id]: { ...o[id], ...u } as Partial<HubCharacter> }));
    if ("customImage" in u && Object.keys(u).length === 1) return; // já salvo pela rota de upload
    try {
      const { customImage: _ignored, ...rest } = u;
      void _ignored;
      await updateCharacter(id, rest);
    } catch {
      setError("Não deu para salvar. Tente de novo.");
    }
  };

  const doImport = () =>
    startImport(async () => {
      setImportMsg(null);
      try {
        const r = await importMissingCharacters();
        setImportMsg(r.failed ? `${r.total} personagens importados; ${r.failed} obra(s) falharam, tente de novo.` : `${r.total} personagens importados.`);
      } catch {
        setImportMsg("A AniList não respondeu. Espere um pouco e tente de novo.");
      }
    });

  const errorBox = error && (
    <p className="border border-danger bg-mark px-3 py-2 text-sm text-danger">
      {error} <button className="ml-2 underline" onClick={() => setError(null)}>Fechar</button>
    </p>
  );

  // o x1 usa o tier inteiro, mesmo com filtro ligado
  if (duel)
    return (
      <div className="space-y-5">
        {errorBox}
        <X1 key={`${duel.tier}-${duel.id}`} kind="personagem" tier={duel.tier} firstId={duel.id} fighters={characters.filter((c) => c.tier === duel.tier).map((c) => ({ ...c, subtitle: [...new Set(c.obras.map((o) => o.title))].join(", ") }))} onOrder={(ids, placed) => arrange(ids, duel.tier, placed)} onClose={() => setDuel(null)} />
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {mode === "selecao" && <h1 className="font-display mb-2 text-4xl">Personagens</h1>}
          <p className="text-soft">
            {ofType.length - trashCount} personagens, {trashCount} no lixo
          </p>
        </div>
        <div className="flex items-center gap-3">
          {importMsg && <span className="text-sm text-soft">{importMsg}</span>}
          {pendingObras > 0 && (
            <button onClick={doImport} disabled={importing} className="btn px-3 py-1.5 text-sm font-semibold disabled:opacity-60">
              {importing ? "Importando…" : `Importar personagens de ${pendingObras} obra${pendingObras > 1 ? "s" : ""}`}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
        <div role="group" aria-label="Mangás ou animes" className="flex max-sm:order-first max-sm:col-span-2">
          {TYPES.map(([t, label]) => (
            <button
              key={t}
              aria-pressed={t === type}
              onClick={() => {
                if (t === type) return;
                setType(t);
                setObra(null);
              }}
              className={`chip ${t === type ? "chip-on" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
        <select
          value={obra ?? ""}
          onChange={(e) => setObra(e.target.value ? Number(e.target.value) : null)}
          aria-label="Filtrar por obra"
          className="border border-line bg-hole px-3 py-1.5 text-sm text-ink sm:max-w-64"
        >
          <option value="">Todas as obras</option>
          {obras.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title} ({o.count})
            </option>
          ))}
        </select>
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Filtrar por papel" className="px-3 py-1.5 text-sm">
          <option value="">Principais e secundários</option>
          <option value="MAIN">Só principais</option>
          <option value="SUPPORTING">Só secundários</option>
        </select>
        <select value={gender} onChange={(e) => setGender(e.target.value as Gender)} aria-label="Filtrar por gênero" className="px-3 py-1.5 text-sm">
          <option value="">Todos os gêneros</option>
          <option value="Female">Feminino</option>
          <option value="Male">Masculino</option>
          <option value="none">Não informado</option>
        </select>
        {mode !== "ranking" && (
          <button role="switch" aria-checked={showTrash} onClick={() => setShowTrash(!showTrash)} className="flex items-center gap-2.5 px-2 py-1.5 text-sm font-semibold text-ink">
            <span className={`relative h-6 w-11 rounded-full border-2 transition-colors ${showTrash ? "border-sun bg-sun" : "border-line bg-night"}`}>
              <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full transition-transform ${showTrash ? "translate-x-5 bg-coal" : "bg-white"}`} />
            </span>
            Mostrar lixo
          </button>
        )}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar personagem"
          aria-label="Buscar personagem"
          className="border max-sm:order-first max-sm:col-span-2 sm:ml-auto sm:w-44 border-line bg-hole px-3 py-1.5 text-sm text-ink"
        />
      </div>

      {errorBox}

      {characters.length === 0 ? (
        <p className="border border-dashed border-line p-12 text-center text-sm text-faint">
          {pendingObras ? "Importe os personagens das suas obras para começar." : "Adicione obras à biblioteca para ver os personagens aqui."}
        </p>
      ) : (mode === "tier" ? matching : filtered).length === 0 ? (
        <p className="py-12 text-center text-soft">Nenhum personagem com esse filtro. Para ver os que estão no lixo, ligue “Mostrar lixo”.</p>
      ) : mode === "selecao" ? (
        <SelectScreen
          characters={filtered}
          all={ofType}
          showTrash={showTrash}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onUpdate={update}
          onTier={place}
          onError={setError}
        />
      ) : mode === "ranking" ? (
        <RankingView characters={filtered} mine />
      ) : (
        <TierBoard items={matching} all={characters} trash={showTrash ? "shown" : "hidden"} onPlace={place} onDuel={openDuel} />
      )}

      {toast}
    </div>
  );
}
