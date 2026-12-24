/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { db } from "@/lib/db";
import { candidatesFor, KIND_LABELS } from "@/lib/lists";
import { Empty } from "./Tabs";

/** Cartões das listas de uma pessoa. `base`: começo do link de cada lista */
export async function ListCards({ userId, base, empty }: { userId: number; base: string; empty: string }) {
  const lists = await db.list.findMany({ where: { userId }, include: { items: { orderBy: { position: "asc" } } }, orderBy: { updatedAt: "desc" } });
  if (lists.length === 0) return <Empty text={empty} />;

  // imagens dos 5 primeiros de cada lista
  const previews = await Promise.all(
    lists.map(async (l) => {
      const top = l.items.slice(0, 5);
      if (l.kind === "FREE") return top.map((i) => ({ key: i.id, image: null as string | null, title: i.text ?? "" }));
      const cands = await candidatesFor(userId, l.kind, top.map((i) => i.refId!).filter(Boolean));
      const byId = new Map(cands.map((c) => [c.refId, c]));
      return top.map((i) => ({ key: i.id, image: byId.get(i.refId!)?.image ?? null, title: byId.get(i.refId!)?.title ?? "" }));
    }),
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {lists.map((l, li) => (
        <Link key={l.id} href={`${base}/${l.id}`} className="group paper p-4 hover:border-ink">
          <p className="text-sm text-accent">{KIND_LABELS[l.kind] ?? l.kind} · {l.items.length} {l.items.length === 1 ? "item" : "itens"}</p>
          <p className="mt-0.5 text-lg font-semibold text-ink group-hover:text-ink">{l.title}</p>
          {l.description && <p className="line-clamp-2 text-sm text-faint">{l.description}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {previews[li].map((p, i) =>
              p.image ? (
                <div key={p.key} className="relative h-16 w-12 overflow-hidden border border-line">
                  <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
                  <span className="absolute left-0 top-0 sticker px-1 text-[13px] font-bold text-ink">{i + 1}</span>
                </div>
              ) : (
                <span key={p.key} className="max-w-full truncate border border-line px-2 py-1 text-sm text-soft">{i + 1}. {p.title}</span>
              ),
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
