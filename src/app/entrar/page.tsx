import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EnterForm } from "@/components/AccountForms";
import { getUser } from "@/lib/auth";

type SP = Promise<{ nova?: string }>;

export default function EntrarPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="mx-auto max-w-md py-6">
      <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
        <Enter searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Enter({ searchParams }: { searchParams: SP }) {
  if (await getUser()) redirect("/");
  const creating = (await searchParams).nova === "1";
  return (
    <>
      <h1 className="font-display text-4xl">{creating ? "Criar conta" : "Entrar"}</h1>
      <p className="mb-6 mt-2 text-soft">Seus animes, mangás e personagens, com notas, tiers e listas para comparar com os amigos.</p>
      <EnterForm key={creating ? "nova" : "entrar"} creating={creating} needsInvite={!!process.env.CODIGO_CONVITE} />
    </>
  );
}
