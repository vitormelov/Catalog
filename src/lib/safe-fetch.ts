import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

// Endereços internos: um link enviado por alguém não pode fazer o servidor acessar a própria rede
const v4 = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const)
  v4.addSubnet(net, bits, "ipv4");
// no IPv6 só vale o espaço público (2000::/3), menos os túneis que escondem um IPv4 dentro
const v6public = new BlockList();
v6public.addSubnet("2000::", 3, "ipv6");
const v6tunnel = new BlockList();
v6tunnel.addSubnet("2002::", 16, "ipv6");
v6tunnel.addSubnet("2001::", 32, "ipv6");

export function isPublicAddress(ip: string) {
  const kind = isIP(ip);
  if (kind === 4) return !v4.check(ip, "ipv4");
  if (kind === 6) return v6public.check(ip, "ipv6") && !v6tunnel.check(ip, "ipv6");
  return false;
}

// conferido na hora de conectar, então o nome não pode mudar de endereço entre a checagem e o uso
const publicLookup: LookupFunction = (host, options, done) =>
  lookup(host, { ...options, all: true }, (err, found) => {
    if (err) return done(err, "", 0);
    if (!found.length || !found.every((a) => isPublicAddress(a.address))) return done(new Error("endereço interno"), "", 0);
    if (options.all) return done(null, found);
    done(null, found[0].address, found[0].family);
  });

export type Download = { status: number; type: string; bytes: Uint8Array };

/** Baixa um arquivo público, com limite de tamanho e de tempo */
export async function downloadPublic(link: string, maxBytes: number, redirects = 4): Promise<Download> {
  const url = new URL(link);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("protocolo não aceito");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) throw new Error("endereço interno");

  const next = await new Promise<Download | string>((ok, fail) => {
    const req = (url.protocol === "https:" ? https : http).get(
      url,
      { lookup: publicLookup, signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0 catalog", Accept: "image/*" } },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return ok(new URL(res.headers.location, url).href);
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > maxBytes) return res.destroy(new RangeError("grande demais"));
          chunks.push(c);
        });
        res.on("error", fail);
        res.on("end", () => ok({ status, type: (res.headers["content-type"] ?? "").split(";")[0].trim(), bytes: new Uint8Array(Buffer.concat(chunks)) }));
      },
    );
    req.on("error", fail);
  });
  if (typeof next !== "string") return next;
  if (redirects === 0) throw new Error("redirecionamentos demais");
  return downloadPublic(next, maxBytes, redirects - 1);
}
