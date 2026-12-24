import { db } from "@/lib/db";
import { getCharacters } from "@/lib/anilist";

export async function importCharactersFor(mediaId: number) {
  const media = await db.media.findUniqueOrThrow({ where: { id: mediaId } });
  const edges = await getCharacters(media.anilistId);
  for (const e of edges) {
    const n = e.node;
    const data = { name: n.name.full, nameNative: n.name.native, image: n.image.large, gender: n.gender, age: n.age };
    const ch = await db.character.upsert({ where: { anilistId: n.id }, create: { anilistId: n.id, ...data }, update: data });
    await db.mediaCharacter.upsert({
      where: { mediaId_characterId: { mediaId, characterId: ch.id } },
      create: { mediaId, characterId: ch.id, role: e.role },
      update: { role: e.role },
    });
  }
  await db.media.update({ where: { id: mediaId }, data: { charactersSyncedAt: new Date() } });
  return edges.length;
}
