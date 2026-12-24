import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteUpload, saveImageFromRequest, UploadError } from "@/lib/uploads";

// Imagem de corpo inteiro do personagem (arquivo ou link), só na sua conta
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getUser();
  if (!me) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  const characterId = Number((await params).id);
  if (!Number.isInteger(characterId) || !(await db.character.findUnique({ where: { id: characterId } }))) {
    return Response.json({ error: "Personagem não encontrado." }, { status: 404 });
  }
  const key = { userId: me.id, characterId };
  try {
    const customImage = await saveImageFromRequest(req, me.id, `p${characterId}`);
    const before = await db.characterRating.findUnique({ where: { userId_characterId: key } });
    await db.characterRating.upsert({ where: { userId_characterId: key }, create: { ...key, customImage }, update: { customImage } });
    await deleteUpload(before?.customImage, me.id);
    revalidatePath("/personagens");
    return Response.json({ customImage });
  } catch (e) {
    if (!(e instanceof UploadError)) console.error("[imagem]", e);
    return Response.json({ error: e instanceof UploadError ? e.message : "Não deu para salvar a imagem." }, { status: 400 });
  }
}
