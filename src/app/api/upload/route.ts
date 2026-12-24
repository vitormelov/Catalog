import { getUser } from "@/lib/auth";
import { saveImageFromRequest, UploadError } from "@/lib/uploads";

// Envio genérico de imagem (prints de cenas). Devolve { path }.
export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return Response.json({ error: "Entre na sua conta." }, { status: 401 });
  try {
    return Response.json({ path: await saveImageFromRequest(req, me.id, "c") });
  } catch (e) {
    if (!(e instanceof UploadError)) console.error("[imagem]", e);
    return Response.json({ error: e instanceof UploadError ? e.message : "Não deu para salvar a imagem." }, { status: 400 });
  }
}
