const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const money = (v: number | null | undefined) => (v == null ? "—" : brl.format(v));

/** "39,90" ou "39.90" ou "R$ 39,90" -> 39.9 */
export function parseMoney(text: string): number | null {
  const t = text.replace(/[R$\s]/g, "").trim();
  if (!t) return null;
  const normalized = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export const toMoneyInput = (v: number | null | undefined) => (v == null ? "" : v.toFixed(2).replace(".", ","));

export const PUBLISHERS = ["Panini", "JBC", "NewPOP", "Devir", "Pipoca & Nanquim", "Conrad", "MPEG", "Darkside", "Suma", "Veneta"];
export const EDITIONS = ["Normal", "Deluxe", "Big", "3 em 1", "2 em 1", "Box", "Especial", "Digital"];
export const STORES = ["Amazon", "Panini (site)", "Mercado Livre", "Shopee", "Livraria", "Banca", "Comic shop", "Evento", "Sebo"];

export const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** data do input (YYYY-MM-DD) guardada ao meio-dia UTC, para não mudar de dia com fuso */
export const dateFromInput = (s: string) => new Date(`${s}T12:00:00.000Z`);
export const dateToInput = (d: Date) => d.toISOString().slice(0, 10);
