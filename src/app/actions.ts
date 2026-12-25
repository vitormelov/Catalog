"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { airedEpisodes, cleanDescription, getMedia } from "@/lib/anilist";
import { STATUSES } from "@/lib/labels";
import { dateFromInput } from "@/lib/money";

const myId = async () => (await requireUser()).id;

/** Confere que a obra está na biblioteca de quem pediu */
async function myMedia(id: number) {
  const userId = await myId();
  const entry = await db.entry.findFirst({ where: { userId, mediaId: Number(id) }, include: { media: true } });
  if (!entry) throw new Error("Esta obra não está na sua biblioteca.");
  return { userId, mediaId: entry.mediaId, media: entry.media, key: { userId_mediaId: { userId, mediaId: entry.mediaId } } };
}

export async function addToLibrary(anilistId: number, status: string) {
  const userId = await myId();
  const m = await getMedia(anilistId);
  const data = {
    malId: m.idMal,
    type: m.type,
    title: m.title.romaji,
    titleEnglish: m.title.english,
    titleNative: m.title.native,
    coverImage: m.coverImage.extraLarge ?? m.coverImage.large,
    bannerImage: m.bannerImage,
    color: m.coverImage.color,
    description: cleanDescription(m.description),
    format: m.format,
    episodes: m.episodes,
    chapters: m.chapters,
    volumes: m.volumes,
    releaseStatus: m.status,
    seasonYear: m.seasonYear ?? m.startDate?.year ?? null,
    genres: JSON.stringify(m.genres ?? []),
    averageScore: m.averageScore,
  };
  const media = await db.media.upsert({
    where: { anilistId },
    create: { anilistId, ...data },
    update: data,
  });
  const safeStatus = (STATUSES as readonly string[]).includes(status) ? status : "PLANNING";
  await db.entry.upsert({
    where: { userId_mediaId: { userId, mediaId: media.id } },
    create: {
      userId,
      mediaId: media.id,
      status: safeStatus,
      progress: safeStatus === "COMPLETED" ? ((m.type === "ANIME" ? m.episodes : m.chapters) ?? 0) : 0,
      progressVolumes: safeStatus === "COMPLETED" ? (m.volumes ?? 0) : 0,
      startedAt: safeStatus === "CURRENT" ? new Date() : null,
    },
    update: {},
  });
  // personagens entram junto (se a AniList falhar, dá para importar depois)
  try {
    const { importCharactersFor } = await import("@/lib/characters");
    if (!media.charactersSyncedAt) await importCharactersFor(media.id);
  } catch (e) {
    console.warn("[personagens] importação falhou:", String(e));
  }
  revalidatePath("/");
  redirect(`/obra/${media.id}`);
}

export type EntryUpdate = {
  status: string;
  score: number | null;
  progress: number;
  progressVolumes: number;
  review: string;
  favorite: boolean;
  startedAt: string | null;
  finishedAt: string | null;
};

export async function updateEntry(id: number, u: EntryUpdate) {
  const { mediaId, media, key } = await myMedia(id);
  const max = media.type === "ANIME" ? media.episodes : media.chapters;
  const status = (STATUSES as readonly string[]).includes(u.status) ? u.status : "PLANNING";
  const score = u.score == null ? null : Math.min(10, Math.max(0, Math.round(u.score * 2) / 2));
  let progress = Math.max(0, Math.floor(u.progress || 0));
  if (max) progress = Math.min(progress, max);
  let finishedAt = u.finishedAt ? new Date(u.finishedAt) : null;
  if (status === "COMPLETED") {
    if (max) progress = max;
    finishedAt ??= new Date();
  }
  const saved = await db.entry.update({
    where: key,
    data: {
      status,
      score,
      progress,
      progressVolumes: Math.max(0, Math.floor(u.progressVolumes || 0)),
      review: u.review.trim() || null,
      favorite: u.favorite,
      startedAt: u.startedAt ? new Date(u.startedAt) : null,
      finishedAt,
    },
  });
  revalidatePath("/");
  revalidatePath(`/obra/${mediaId}`);
  const d = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : null);
  return {
    status: saved.status,
    score: saved.score,
    progress: saved.progress,
    progressVolumes: saved.progressVolumes,
    review: saved.review ?? "",
    favorite: saved.favorite,
    startedAt: d(saved.startedAt),
    finishedAt: d(saved.finishedAt),
  } satisfies EntryUpdate;
}

/** Tira a obra da sua biblioteca, com o que você registrou nela. A obra em si fica, porque outras pessoas podem ter */
export async function removeFromLibrary(id: number) {
  const { userId, mediaId, key } = await myMedia(id);
  const mine = { userId, mediaId };
  const [scenes, arcs] = await Promise.all([
    db.scene.findMany({ where: mine, select: { id: true, image: true } }),
    db.arc.findMany({ where: mine, select: { id: true } }),
  ]);
  await db.$transaction([
    db.listItem.deleteMany({ where: { refId: { in: scenes.map((x) => x.id) }, list: { userId, kind: "SCENE" } } }),
    db.listItem.deleteMany({ where: { refId: { in: arcs.map((x) => x.id) }, list: { userId, kind: "ARC" } } }),
    db.scene.deleteMany({ where: mine }),
    db.arc.deleteMany({ where: mine }),
    db.purchase.deleteMany({ where: mine }),
    db.collection.deleteMany({ where: mine }),
    db.episodeRating.deleteMany({ where: { userId, episode: { mediaId } } }),
    db.entry.delete({ where: key }),
  ]);
  const { deleteUpload } = await import("@/lib/uploads");
  for (const x of scenes) await deleteUpload(x.image, userId);
  revalidatePath("/");
  redirect("/");
}

// ---------- Episódios ----------

const clampScore = (s: number | null) => (s == null || Number.isNaN(s) ? null : Math.min(10, Math.max(0, Math.round(s * 2) / 2)));

export async function syncEpisodes(id: number) {
  const { mediaId, media } = await myMedia(id);
  const { fetchEpisodeList } = await import("@/lib/episodes");
  const fetched = await fetchEpisodeList(media.anilistId, media.malId);
  const sources = fetched.sources;

  // Limite = episódios já lançados segundo a AniList (as APIs às vezes trazem episódios futuros vazios)
  let cap: number | null = media.episodes;
  try {
    const fresh = await getMedia(media.anilistId);
    cap = airedEpisodes(fresh);
    if (fresh.episodes !== media.episodes || fresh.status !== media.releaseStatus) {
      await db.media.update({ where: { id: mediaId }, data: { episodes: fresh.episodes, releaseStatus: fresh.status } });
    }
  } catch {
    // sem AniList: usa o que já sabemos
  }

  let episodes = fetched.episodes;
  if (cap != null) {
    episodes = episodes.filter((e) => e.number <= cap);
  } else {
    // sem limite conhecido: corta episódios vazios do final
    let last = episodes.length;
    while (last > 0 && !episodes[last - 1].title) last--;
    episodes = episodes.slice(0, last);
  }
  // completa números que faltam (ex.: API sem os episódios mais recentes)
  const have = new Set(episodes.map((e) => e.number));
  const upTo = Math.max(cap ?? 0, episodes.at(-1)?.number ?? 0);
  for (let n = 1; n <= upTo; n++) {
    if (!have.has(n)) {
      episodes.push({ number: n, title: null, titleJapanese: null, aired: null, filler: false, recap: false, malScore: null, thumbnail: null });
    }
  }
  episodes.sort((a, b) => a.number - b.number);

  await db.$transaction(
    episodes.map((e) =>
      db.episode.upsert({
        where: { mediaId_number: { mediaId, number: e.number } },
        create: { mediaId, ...e },
        // só atualiza dados da API (e não apaga o que a API não trouxe); as notas ficam em EpisodeRating
        update: {
          title: e.title ?? undefined,
          titleJapanese: e.titleJapanese ?? undefined,
          aired: e.aired ?? undefined,
          filler: e.filler || undefined,
          recap: e.recap || undefined,
          malScore: e.malScore ?? undefined,
          thumbnail: e.thumbnail ?? undefined,
        },
      }),
    ),
  );
  await db.media.update({ where: { id: mediaId }, data: { episodesSyncedAt: new Date() } });
  revalidatePath(`/obra/${mediaId}`);
  return { count: episodes.length, sources };
}

export async function addEpisodes(id: number, upTo: number) {
  const { mediaId, media } = await myMedia(id);
  const last = await db.episode.findFirst({ where: { mediaId }, orderBy: { number: "desc" } });
  const from = (last?.number ?? 0) + 1;
  // a lista vale para todo mundo, então não passa do total da obra
  const to = Math.min(Math.floor(upTo), media.episodes ?? from + 199);
  if (!(to >= from)) return;
  await db.episode.createMany({ data: Array.from({ length: to - from + 1 }, (_, i) => ({ mediaId, number: from + i })) });
  revalidatePath(`/obra/${mediaId}`);
}

async function saveEpisode(id: number, data: { score?: number | null; note?: string | null; ratedAt?: Date | null }) {
  const userId = await myId();
  const ep = await db.episode.findFirst({ where: { id: Number(id), media: { entries: { some: { userId } } } } });
  if (!ep) throw new Error("Este episódio não está na sua biblioteca.");
  const key = { userId, episodeId: ep.id };
  await db.episodeRating.upsert({ where: { userId_episodeId: key }, create: { ...key, ...data }, update: data });
  revalidatePath(`/obra/${ep.mediaId}`);
  return { userId, ep };
}

export async function rateEpisode(episodeId: number, score: number | null) {
  const { userId, ep } = await saveEpisode(episodeId, { score: clampScore(score), ratedAt: score == null ? null : new Date() });
  // dar nota num episódio conta como assistido
  if (score != null) {
    await db.entry.updateMany({ where: { userId, mediaId: ep.mediaId, progress: { lt: ep.number } }, data: { progress: ep.number } });
  }
  revalidatePath("/rankings");
  revalidatePath("/");
}

export async function updateEpisodeNote(episodeId: number, note: string) {
  await saveEpisode(episodeId, { note: note.trim() || null });
}

// ---------- Arcos ----------

export type ArcInput = { name: string; start: number; end: number; score: number | null; description: string };

function cleanArc(a: ArcInput) {
  const name = a.name.trim();
  if (!name) throw new Error("Dê um nome ao arco.");
  let start = Math.max(1, Math.floor(a.start || 1));
  let end = Math.max(1, Math.floor(a.end || start));
  if (end < start) [start, end] = [end, start];
  return { name, start, end, score: clampScore(a.score), description: a.description.trim() || null };
}

async function myArc(id: number) {
  return db.arc.findFirstOrThrow({ where: { id: Number(id), userId: await myId() } });
}

export async function createArc(id: number, a: ArcInput) {
  const { userId, mediaId } = await myMedia(id);
  await db.arc.create({ data: { userId, mediaId, ...cleanArc(a) } });
  revalidatePath(`/obra/${mediaId}`);
  revalidatePath("/rankings");
}

export async function updateArc(arcId: number, a: ArcInput) {
  const arc = await myArc(arcId);
  await db.arc.update({ where: { id: arc.id }, data: cleanArc(a) });
  revalidatePath(`/obra/${arc.mediaId}`);
  revalidatePath("/rankings");
}

export async function deleteArc(arcId: number) {
  const arc = await myArc(arcId);
  await db.arc.delete({ where: { id: arc.id } });
  revalidatePath(`/obra/${arc.mediaId}`);
  revalidatePath("/rankings");
}

// ---------- Personagens ----------

export async function importCharacters(id: number) {
  const { mediaId } = await myMedia(id);
  const { importCharactersFor } = await import("@/lib/characters");
  const count = await importCharactersFor(mediaId);
  revalidatePath("/personagens");
  revalidatePath(`/obra/${mediaId}`);
  return count;
}

/** Importa personagens das obras da biblioteca que ainda não têm. */
export async function importMissingCharacters() {
  const userId = await myId();
  const { importCharactersFor } = await import("@/lib/characters");
  const pending = await db.media.findMany({ where: { charactersSyncedAt: null, entries: { some: { userId } } }, select: { id: true } });
  let total = 0;
  let failed = 0;
  for (const m of pending) {
    try {
      total += await importCharactersFor(m.id);
    } catch {
      failed++;
    }
    await new Promise((r) => setTimeout(r, 700));
  }
  revalidatePath("/personagens");
  return { obras: pending.length - failed, total, failed };
}

export type CharacterUpdate = { note?: string; favorite?: boolean };

export async function updateCharacter(id: number, u: CharacterUpdate) {
  const key = { userId: await myId(), characterId: Number(id) };
  const data: { note?: string | null; favorite?: boolean } = {};
  if ("note" in u) data.note = u.note?.trim() || null;
  if ("favorite" in u) data.favorite = !!u.favorite;
  await db.characterRating.upsert({ where: { userId_characterId: key }, create: { ...key, ...data }, update: data });
  revalidatePath("/personagens");
}

/** Grava o tier e a posição de cada personagem mexido. `placed`: se já achou o lugar no x1 */
export async function placeCharacters(rows: { id: number; tier: string | null; position: number; placed?: boolean }[]) {
  const { TIERS } = await import("@/lib/tiers");
  if (rows.some((r) => r.tier != null && !TIERS.includes(r.tier))) throw new Error("Tier inválido.");
  const userId = await myId();
  await db.$transaction(
    rows.map((r) => {
      const key = { userId, characterId: r.id };
      const data = { tier: r.tier, position: Math.trunc(r.position) || 0, ...(r.placed == null ? {} : { placed: !!r.placed }) };
      return db.characterRating.upsert({ where: { userId_characterId: key }, create: { ...key, ...data }, update: data });
    }),
  );
  revalidatePath("/personagens");
}

/** O mesmo para animes e mangás (id = id da obra). SQL direto para não mexer na data de "recentes" */
export async function placeWorks(rows: { id: number; tier: string | null; position: number }[]) {
  const { RANKED_TIERS } = await import("@/lib/tiers");
  if (rows.some((r) => r.tier != null && !(RANKED_TIERS as readonly string[]).includes(r.tier))) throw new Error("Tier inválido.");
  const userId = await myId();
  await db.$transaction(rows.map((r) => db.$executeRaw`UPDATE "Entry" SET "tier" = ${r.tier}, "position" = ${Math.trunc(r.position) || 0} WHERE "userId" = ${userId} AND "mediaId" = ${r.id}`));
  revalidatePath("/");
}

export async function removeCustomImage(id: number) {
  const userId = await myId();
  const key = { userId_characterId: { userId, characterId: Number(id) } };
  const before = await db.characterRating.findUniqueOrThrow({ where: key });
  await db.characterRating.update({ where: key, data: { customImage: null } });
  const { deleteUpload } = await import("@/lib/uploads");
  await deleteUpload(before.customImage, userId);
  revalidatePath("/personagens");
  return id;
}

// ---------- Gastos ----------

export type PurchaseInput = {
  volumes: number[]; // um ou vários volumes de uma vez (vazio = item avulso)
  label: string;
  price: number; // preço por volume
  coverPrice: number | null;
  store: string;
  publisher: string;
  edition: string;
  condition: string;
  date: string; // YYYY-MM-DD
  notes: string;
};

function purchaseData(p: PurchaseInput) {
  if (!(p.price >= 0)) throw new Error("Preço inválido.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error("Data inválida.");
  return {
    label: p.label.trim() || null,
    price: Math.round(p.price * 100) / 100,
    coverPrice: p.coverPrice == null ? null : Math.round(p.coverPrice * 100) / 100,
    store: p.store.trim() || null,
    publisher: p.publisher.trim() || null,
    edition: p.edition.trim() || null,
    condition: p.condition === "USADO" ? "USADO" : "NOVO",
    date: dateFromInput(p.date),
    notes: p.notes.trim() || null,
  };
}

function revalidateSpending(mediaId: number) {
  revalidatePath(`/obra/${mediaId}`);
  revalidatePath("/gastos");
}

export async function addPurchases(id: number, p: PurchaseInput) {
  const { userId, mediaId, key } = await myMedia(id);
  const data = purchaseData(p);
  const volumes = [...new Set(p.volumes.filter((v) => Number.isInteger(v) && v > 0))].slice(0, 300);
  if (volumes.length === 0) {
    await db.purchase.create({ data: { userId, mediaId, volume: null, ...data } });
  } else {
    await db.purchase.createMany({ data: volumes.map((volume) => ({ userId, mediaId, volume, ...data })) });
  }
  // lembra editora/edição/preço de capa na coleção
  await db.collection.upsert({
    where: key,
    create: { userId, mediaId, publisher: data.publisher, edition: data.edition, coverPrice: data.coverPrice },
    update: {
      ...(data.publisher ? { publisher: data.publisher } : {}),
      ...(data.edition ? { edition: data.edition } : {}),
      ...(data.coverPrice != null ? { coverPrice: data.coverPrice } : {}),
    },
  });
  revalidateSpending(mediaId);
}

async function myPurchase(id: number) {
  return db.purchase.findFirstOrThrow({ where: { id: Number(id), userId: await myId() } });
}

export async function updatePurchase(id: number, p: PurchaseInput) {
  const volume = p.volumes[0] && p.volumes[0] > 0 ? Math.floor(p.volumes[0]) : null;
  const row = await myPurchase(id);
  await db.purchase.update({ where: { id: row.id }, data: { volume, ...purchaseData(p) } });
  revalidateSpending(row.mediaId);
}

export async function deletePurchase(id: number) {
  const row = await myPurchase(id);
  await db.purchase.delete({ where: { id: row.id } });
  revalidateSpending(row.mediaId);
}

export type CollectionInput = { publisher: string; edition: string; totalVolumes: number | null; coverPrice: number | null; notes: string };

export async function updateCollection(id: number, c: CollectionInput) {
  const { userId, mediaId, key } = await myMedia(id);
  const data = {
    publisher: c.publisher.trim() || null,
    edition: c.edition.trim() || null,
    totalVolumes: c.totalVolumes && c.totalVolumes > 0 ? Math.floor(c.totalVolumes) : null,
    coverPrice: c.coverPrice == null ? null : Math.round(c.coverPrice * 100) / 100,
    notes: c.notes.trim() || null,
  };
  await db.collection.upsert({ where: key, create: { userId, mediaId, ...data }, update: data });
  revalidateSpending(mediaId);
}

// ---------- Cenas ----------

export type SceneInput = {
  mediaId: number;
  title: string;
  episode: number | null;
  timestamp: string;
  image: string | null;
  youtube: string;
  description: string;
  score: number | null;
};

async function sceneData(s: SceneInput) {
  const { userId, mediaId } = await myMedia(s.mediaId);
  const { ownsImage } = await import("@/lib/uploads");
  const { youtubeId, youtubeTime } = await import("@/lib/youtube");
  const title = s.title.trim();
  if (!title) throw new Error("Dê um nome à cena.");
  const yt = s.youtube.trim() ? youtubeId(s.youtube) : null;
  if (s.youtube.trim() && !yt) throw new Error("Link do YouTube inválido.");
  const stamp = s.timestamp.trim() || (s.youtube ? youtubeTime(s.youtube) : null);
  if (stamp && !/^\d{1,2}(:\d{2}){1,2}$/.test(stamp)) throw new Error("Tempo no formato 12:34.");
  return {
    userId,
    mediaId,
    title,
    episode: s.episode && s.episode > 0 ? Math.floor(s.episode) : null,
    timestamp: stamp || null,
    image: ownsImage(s.image, userId) ? s.image : null,
    youtubeId: yt,
    description: s.description.trim() || null,
    score: clampScore(s.score),
  };
}

async function myScene(id: number) {
  return db.scene.findFirstOrThrow({ where: { id: Number(id), userId: await myId() } });
}

export async function createScene(s: SceneInput) {
  const scene = await db.scene.create({ data: await sceneData(s) });
  revalidatePath("/cenas");
  revalidatePath(`/obra/${scene.mediaId}`);
  return scene.id;
}

export async function updateScene(id: number, s: SceneInput) {
  const before = await myScene(id);
  const data = await sceneData(s);
  await db.scene.update({ where: { id: before.id }, data });
  if (before.image && before.image !== data.image) {
    const { deleteUpload } = await import("@/lib/uploads");
    await deleteUpload(before.image, before.userId);
  }
  revalidatePath("/cenas");
  revalidatePath("/listas", "layout");
}

export async function deleteScene(id: number) {
  const scene = await myScene(id);
  await db.scene.delete({ where: { id: scene.id } });
  const { deleteUpload } = await import("@/lib/uploads");
  await deleteUpload(scene.image, scene.userId);
  await db.listItem.deleteMany({ where: { refId: scene.id, list: { userId: scene.userId, kind: "SCENE" } } });
  revalidatePath("/cenas");
  revalidatePath("/listas", "layout");
}

export async function rateScene(id: number, score: number | null) {
  await db.scene.update({ where: { id: (await myScene(id)).id }, data: { score: clampScore(score) } });
  revalidatePath("/cenas");
}

// ---------- Listas ----------

async function myList(id: number) {
  return db.list.findFirstOrThrow({ where: { id: Number(id), userId: await myId() } });
}

async function myListItem(id: number) {
  return db.listItem.findFirstOrThrow({ where: { id: Number(id), list: { userId: await myId() } } });
}

const LIST_KINDS = ["CHARACTER", "MEDIA", "EPISODE", "ARC", "SCENE", "FREE"];

export async function createList(title: string, kind: string, description: string) {
  const t = title.trim();
  if (!t) throw new Error("Dê um nome à lista.");
  const list = await db.list.create({
    data: { userId: await myId(), title: t, kind: LIST_KINDS.includes(kind) ? kind : "FREE", description: description.trim() || null },
  });
  revalidatePath("/listas");
  redirect(`/listas/${list.id}`);
}

export async function updateList(id: number, title: string, description: string) {
  const t = title.trim();
  if (!t) throw new Error("Dê um nome à lista.");
  await db.list.update({ where: { id: (await myList(id)).id }, data: { title: t, description: description.trim() || null } });
  revalidatePath("/listas", "layout");
}

export async function deleteList(id: number) {
  await db.list.delete({ where: { id: (await myList(id)).id } });
  revalidatePath("/listas", "layout");
  redirect("/listas");
}

export async function addListItem(id: number, item: { refId?: number | null; text?: string | null }) {
  const list = await myList(id);
  const listId = list.id;
  const text = item.text?.trim() || null;
  const refId = item.refId ?? null;
  if (list.kind === "FREE" ? !text : refId == null) throw new Error("Item vazio.");
  if (refId != null) {
    const { candidatesFor } = await import("@/lib/lists");
    if (!(await candidatesFor(list.userId, list.kind, [refId])).length) throw new Error("Este item não está no seu catálogo.");
  }
  if (refId != null && (await db.listItem.findFirst({ where: { listId, refId } }))) return;
  const last = await db.listItem.findFirst({ where: { listId }, orderBy: { position: "desc" } });
  await db.listItem.create({ data: { listId, refId, text, position: (last?.position ?? 0) + 1 } });
  await db.list.update({ where: { id: listId }, data: { updatedAt: new Date() } });
  revalidatePath("/listas", "layout");
}

export async function reorderList(id: number, itemIds: number[]) {
  const { id: listId } = await myList(id);
  await db.$transaction(itemIds.map((itemId, i) => db.listItem.updateMany({ where: { id: Number(itemId), listId }, data: { position: i + 1 } })));
  await db.list.update({ where: { id: listId }, data: { updatedAt: new Date() } });
  revalidatePath("/listas", "layout");
}

export async function updateListItem(id: number, comment: string, text?: string) {
  const item = await myListItem(id);
  await db.listItem.update({
    where: { id: item.id },
    data: { comment: comment.trim() || null, ...(text !== undefined ? { text: text.trim() || null } : {}) },
  });
  revalidatePath(`/listas/${item.listId}`);
}

export async function removeListItem(id: number) {
  const item = await myListItem(id);
  await db.listItem.delete({ where: { id: item.id } });
  revalidatePath("/listas", "layout");
  return item.listId;
}
