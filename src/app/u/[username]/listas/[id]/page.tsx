/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TIER_STYLE } from "@/components/personagens/types";
import { Empty } from "@/components/Tabs";
import { db } from "@/lib/db";
import { scoreColor } from "@/lib/labels";
import { candidatesFor, KIND_LABELS, listItems } from "@/lib/lists";
import { openProfile } from "@/lib/profile";
import { tierName } from "@/lib/tiers";

type Params = Promise<{ username: string; id: string }>;

export default function ListaDoAmigoPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Lista params={params} />
    </Suspense>
  );
}

async function Lista({ params }: { params: Params }) {
  const { username, id } = await params;
  const { user } = await openProfile(username);
  if (!/^\d{1,9}$/.test(id)) notFound();
  const list = await db.list.findFirst({ where: { id: Number(id), userId: user.id }, include: { items: { orderBy: { position: "asc" } } } });
  if (!list) notFound();
  const refs = list.items.flatMap((i) => i.refId ?? []);
  const items = listItems(list, await candidatesFor(user.id, list.kind, refs));
  const wide = list.kind === "EPISODE" || list.kind === "SCENE";

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/u/${user.username}?ver=listas`} className="text-soft underline">Listas de {user.name}</Link>
        <h1 className="font-display mt-2 text-4xl [overflow-wrap:anywhere]">{list.title}</h1>
        <p className="mt-2 text-soft">{KIND_LABELS[list.kind] ?? list.kind}, {items.length} {items.length === 1 ? "item" : "itens"}</p>
        {list.description && <p className="mt-1 max-w-2xl text-lg text-soft">{list.description}</p>}
      </div>
      {items.length === 0 ? (
        <Empty text="Esta lista ainda está vazia." />
      ) : (
        <ol className="space-y-1.5">
          {items.map((it, i) => (
            <li key={it.id} className="paper flex items-center gap-3 p-2 pr-3">
              <span className={`font-display w-10 shrink-0 text-center text-2xl ${i < 3 ? "text-accent" : "text-faint"}`}>{i + 1}</span>
              {list.kind !== "FREE" && (
                <div className={`shrink-0 overflow-hidden bg-hole ${wide ? "h-12 w-20" : "h-14 w-10"}`}>
                  {it.image && <img src={it.image} alt="" loading="lazy" className="h-full w-full object-cover" />}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink [overflow-wrap:anywhere]">{it.title}</p>
                {it.subtitle && <p className="truncate text-sm text-faint">{it.subtitle}</p>}
                {it.comment && <p className="text-soft [overflow-wrap:anywhere]">“{it.comment}”</p>}
              </div>
              {it.tier && <span className={`shrink-0 px-2 py-0.5 font-bold ${TIER_STYLE[it.tier] ?? ""}`}>{tierName(it.tier)}</span>}
              {it.score != null && <span className={`font-display text-xl ${scoreColor(it.score)}`}>{it.score.toFixed(1).replace(".", ",")}</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
