import { getUser } from "@/lib/auth";
import { areFriends } from "@/lib/friends";
import { getFile } from "@/lib/storage";
import { imageOwner, IMAGE_TYPES } from "@/lib/uploads";

// Serve as imagens enviadas, só para quem enviou e para os amigos
export async function GET(_req: Request, { params }: { params: Promise<{ nome: string }> }) {
  const { nome } = await params;
  const missing = () => new Response("Não encontrado", { status: 404 });
  const owner = imageOwner(nome);
  const me = await getUser();
  if (owner == null || !me) return missing();
  if (owner !== me.id && !(await areFriends(me.id, owner))) return missing();
  const bytes = await getFile(nome);
  if (!bytes) return missing();
  const ext = nome.split(".").pop();
  const type = Object.keys(IMAGE_TYPES).find((t) => IMAGE_TYPES[t] === ext)!;
  return new Response(bytes as BodyInit, {
    headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=86400" },
  });
}
