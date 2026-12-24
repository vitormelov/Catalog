// Mantém prisma/online (Postgres, para o Supabase) igual a prisma/schema.prisma (SQLite, no computador).
//   node scripts/banco-online.mjs <nome>   depois de mudar o schema: cria a migração do Postgres
//   node scripts/banco-online.mjs --conferir   falha se os dois estiverem diferentes (roda no build online)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";

const TARGET = "prisma/online/schema.prisma";
const local = readFileSync("prisma/schema.prisma", "utf8").replace(/\r\n/g, "\n");
const next = local.replace(/provider = "sqlite"\n(\s*)url( *)= env\("DATABASE_URL"\)/, 'provider = "postgresql"\n$1url$2= env("DATABASE_URL")\n$1directUrl = env("DIRECT_URL")');
if (next === local) throw new Error("Não achei o bloco datasource esperado em prisma/schema.prisma");
const wanted = "// Gerado por scripts/banco-online.mjs. Mude prisma/schema.prisma, não este arquivo.\n\n" + next;
const current = existsSync(TARGET) ? readFileSync(TARGET, "utf8").replace(/\r\n/g, "\n") : null;

if (current === wanted) {
  console.log("Banco online em dia.");
} else if (process.argv[2] === "--conferir") {
  console.error("prisma/online está desatualizado. Rode: npm run banco:online -- <nome-da-mudança>");
  process.exit(1);
} else {
  const name = (process.argv[2] ?? "mudanca").replace(/\W+/g, "_").toLowerCase();
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  mkdirSync("prisma/online/migrations", { recursive: true });
  const novo = "prisma/online/novo.prisma";
  writeFileSync(novo, wanted);
  const from = current ? ["--from-schema-datamodel", TARGET] : ["--from-empty"];
  const env = { ...process.env, DATABASE_URL: "postgresql://x/x", DIRECT_URL: "postgresql://x/x" };
  const sql = execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "diff", ...from, "--to-schema-datamodel", novo, "--script"], { encoding: "utf8", env });
  // o Supabase publica as tabelas numa API própria: com RLS ligado e sem regras, só o site (que é o dono) lê
  const lock = [...sql.matchAll(/CREATE TABLE ("\w+")/g)].map((m) => `ALTER TABLE ${m[1]} ENABLE ROW LEVEL SECURITY;`);
  if (!current) lock.push('ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;');
  const dir = `prisma/online/migrations/${stamp}_${name}`;
  mkdirSync(dir);
  writeFileSync(`${dir}/migration.sql`, lock.length ? `${sql}\n${lock.join("\n")}\n` : sql);
  writeFileSync("prisma/online/migrations/migration_lock.toml", 'provider = "postgresql"\n');
  writeFileSync(TARGET, wanted);
  unlinkSync(novo);
  console.log(`Criada ${dir}`);
}
