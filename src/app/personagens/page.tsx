import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadCharacters } from "@/lib/library";
import { CharacterHub } from "@/components/personagens/CharacterHub";

type SP = Promise<{ modo?: string; obra?: string }>;

export default function PersonagensPage({ searchParams }: { searchParams: SP }) {
  return (
    <div>
      <Suspense fallback={<div className="h-[520px] animate-pulse bg-hole" />}>
        <Hub searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Hub({ searchParams }: { searchParams: SP }) {
  const { modo, obra } = await searchParams;
  const { id: userId } = await requireUser();
  const [characters, pendingObras] = await Promise.all([
    loadCharacters(userId),
    db.media.count({ where: { charactersSyncedAt: null, entries: { some: { userId } } } }),
  ]);

  return (
    <CharacterHub
      characters={characters}
      pendingObras={pendingObras}
      initialMode={modo}
      initialObra={obra ? Number(obra) : null}
    />
  );
}
