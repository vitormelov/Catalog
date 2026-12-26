import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Online, a conexão passa pelo Transaction pooler do Supabase (porta 6543), que mistura as consultas
 * preparadas de conexões diferentes. O Prisma só funciona nele com estas opções, então elas são sempre
 * postas aqui, mesmo que faltem ou estejam erradas na variável DATABASE_URL. São 3 conexões, e não 1, para
 * que uma travada não pare o site inteiro.
 */
const poolerUrl = (url?: string) =>
  url && /:6543\/\w+/.test(url) ? url.trim().replace(/(:6543\/\w+)[\s\S]*$/, "$1?pgbouncer=true&connection_limit=3") : undefined;

export const db = globalForPrisma.prisma ?? new PrismaClient({ datasourceUrl: poolerUrl(process.env.DATABASE_URL) });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
