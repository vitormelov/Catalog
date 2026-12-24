import { randomUUID } from "node:crypto";
import { downloadPublic } from "@/lib/safe-fetch";
import { online, putFile, removeFile } from "@/lib/storage";

export const IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

// a Vercel recusa envios acima de 4,5 MB
const MAX_MB = online ? 4 : 15;
const MAX_BYTES = MAX_MB * 1024 * 1024;

export class UploadError extends Error {}

const PREFIX = "/api/imagem/";
/** Nome do arquivo: u<dono>-<tipo>-<código>.<ext>. O dono no nome é o que decide quem pode ver e apagar */
const NAME = /^u(\d+)-[\w-]+\.(png|jpg|webp|gif|avif)$/;

export const imageOwner = (name: string) => {
  const m = NAME.exec(name);
  return m ? Number(m[1]) : null;
};
export const ownsImage = (publicPath: string | null | undefined, userId: number): publicPath is string =>
  !!publicPath?.startsWith(PREFIX) && imageOwner(publicPath.slice(PREFIX.length)) === userId;

/** Lê um arquivo (multipart, campo "file") ou um link ({ url }) da requisição e guarda. Devolve o caminho público. */
export async function saveImageFromRequest(req: Request, userId: number, kind: string): Promise<string> {
  let bytes: Uint8Array;
  let type: string;
  const tooBig = `A imagem passa de ${MAX_MB} MB.`;
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) throw new UploadError("Envie um arquivo de imagem.");
    if (file.size > MAX_BYTES) throw new UploadError(tooBig);
    type = file.type;
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    const { url } = (await req.json().catch(() => ({}))) as { url?: unknown };
    if (typeof url !== "string" || !/^https?:\/\//i.test(url)) throw new UploadError("Cole um link que comece com http:// ou https://");
    const res = await downloadPublic(url, MAX_BYTES).catch((e) => {
      throw new UploadError(e instanceof RangeError ? tooBig : "Não deu para baixar a imagem desse link.");
    });
    if (res.status !== 200) throw new UploadError(`O link respondeu com erro ${res.status}.`);
    ({ type, bytes } = res);
  }
  const ext = Object.hasOwn(IMAGE_TYPES, type) ? IMAGE_TYPES[type] : null;
  if (!ext) throw new UploadError("Formato não suportado. Use PNG, JPG, WEBP, GIF ou AVIF.");
  const name = `u${userId}-${kind}-${randomUUID()}.${ext}`;
  await putFile(name, bytes, type);
  return PREFIX + name;
}

/** Apaga uma imagem enviada por essa pessoa (ignora o resto) */
export async function deleteUpload(publicPath: string | null | undefined, userId: number) {
  if (ownsImage(publicPath, userId)) await removeFile(publicPath.slice(PREFIX.length));
}
