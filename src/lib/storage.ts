import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// Onde ficam as imagens enviadas: na pasta uploads/ do computador ou, online, no Storage do Supabase
const DIR = path.join(process.cwd(), "uploads");
const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.SUPABASE_BUCKET ?? "imagens";
export const online = !!(url && key);
// as chaves novas (sb_secret_...) vão só em apikey; a antiga service_role (eyJ...) também vai em Authorization
const auth: Record<string, string> = key?.startsWith("eyJ") ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key ?? "" };

const remote = (name: string, init?: RequestInit) =>
  fetch(`${url}/storage/v1/object/${bucket}/${name}`, { ...init, cache: "no-store", headers: { ...auth, ...init?.headers } });

export async function putFile(name: string, bytes: Uint8Array, type: string) {
  if (online) {
    const res = await remote(name, { method: "POST", body: new Blob([bytes as BlobPart], { type }), headers: { "Content-Type": type } });
    if (!res.ok) throw new Error(`Storage respondeu ${res.status}: ${await res.text()}`);
    return;
  }
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, name), bytes);
}

export async function getFile(name: string): Promise<Uint8Array | null> {
  if (online) {
    const res = await remote(name);
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  }
  return readFile(path.join(DIR, name)).then((b) => new Uint8Array(b), () => null);
}

export async function removeFile(name: string) {
  if (online) await remote(name, { method: "DELETE" }).catch(() => {});
  else await unlink(path.join(DIR, name)).catch(() => {});
}
