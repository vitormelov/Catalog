import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { candidatesFor, KIND_LABELS, listItems } from "@/lib/lists";
import { TRASH } from "@/lib/tiers";
import { ListEditor } from "@/components/ListEditor";

type Params = Promise<{ id: string }>;

export default function ListaPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
      <Lista params={params} />
    </Suspense>
  );
}

async function Lista({ params }: { params: Params }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { id: userId } = await requireUser();
  const list = await db.list.findFirst({ where: { id, userId }, include: { items: { orderBy: { position: "asc" } } } });
  if (!list) notFound();
  const candidates = await candidatesFor(userId, list.kind);

  return (
    <ListEditor
      list={{ id: list.id, title: list.title, description: list.description, kind: list.kind, kindLabel: KIND_LABELS[list.kind] ?? list.kind }}
      items={listItems(list, candidates)}
      candidates={candidates.filter((c) => c.tier !== TRASH)}
    />
  );
}
