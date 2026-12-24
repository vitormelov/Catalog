import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { ListCards } from "@/components/ListCards";
import { NewListForm } from "@/components/NewListForm";

export default function ListasPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">Listas</h1>
        <p className="mt-2 text-soft">Seus tops do jeito que quiser: personagens, obras, episódios, arcos, cenas ou texto livre.</p>
      </div>
      <NewListForm />
      <Suspense fallback={<div className="h-40 animate-pulse bg-hole" />}>
        <AllLists />
      </Suspense>
    </div>
  );
}

async function AllLists() {
  const { id: userId } = await requireUser();
  return <ListCards userId={userId} base="/listas" empty="Crie sua primeira lista acima." />;
}
