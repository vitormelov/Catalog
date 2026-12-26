import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ScenesBoard } from "@/components/ScenesBoard";

export default function CenasPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Cenas />
    </Suspense>
  );
}

async function Cenas() {
  const { id: userId } = await requireUser();
  const [scenes, obras] = await Promise.all([
    db.scene.findMany({ where: { userId }, include: { media: { select: { id: true, title: true, type: true, bannerImage: true, coverImage: true } } }, orderBy: { createdAt: "desc" } }),
    db.media.findMany({ where: { entries: { some: { userId } } }, select: { id: true, title: true, type: true }, orderBy: { title: "asc" } }),
  ]);
  return (
    <ScenesBoard
      obras={obras}
      scenes={scenes.map((s) => ({
        id: s.id,
        mediaId: s.mediaId,
        mediaTitle: s.media.title,
        mediaType: s.media.type,
        title: s.title,
        episode: s.episode,
        timestamp: s.timestamp,
        cover: s.media.bannerImage ?? s.media.coverImage,
        youtubeId: s.youtubeId,
        description: s.description,
      }))}
    />
  );
}
