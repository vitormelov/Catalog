import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ScenesBoard } from "@/components/ScenesBoard";

type SP = Promise<{ obra?: string; nova?: string }>;

export default function CenasPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Cenas searchParams={searchParams} />
    </Suspense>
  );
}

async function Cenas({ searchParams }: { searchParams: SP }) {
  const { obra, nova } = await searchParams;
  const { id: userId } = await requireUser();
  const [scenes, obras] = await Promise.all([
    db.scene.findMany({ where: { userId }, include: { media: { select: { id: true, title: true, type: true } } }, orderBy: { createdAt: "desc" } }),
    db.media.findMany({ where: { entries: { some: { userId } } }, select: { id: true, title: true, type: true }, orderBy: { title: "asc" } }),
  ]);
  return (
    <ScenesBoard
      obras={obras}
      initialObra={obra ? Number(obra) : null}
      openNew={nova === "1"}
      scenes={scenes.map((s) => ({
        id: s.id,
        mediaId: s.mediaId,
        mediaTitle: s.media.title,
        mediaType: s.media.type,
        title: s.title,
        episode: s.episode,
        timestamp: s.timestamp,
        image: s.image,
        youtubeId: s.youtubeId,
        description: s.description,
        score: s.score,
      }))}
    />
  );
}
