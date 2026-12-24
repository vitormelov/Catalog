import { Suspense } from "react";
import { NameForm, PasswordForm } from "@/components/AccountForms";
import { logout } from "@/app/entrar/actions";
import { requireUser } from "@/lib/auth";

export default function ContaPage() {
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <h1 className="font-display text-4xl">Sua conta</h1>
      <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
        <Conta />
      </Suspense>
    </div>
  );
}

async function Conta() {
  const me = await requireUser();
  return (
    <>
      <div className="-mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg text-soft">
          Seu usuário é <strong className="text-accent">@{me.username}</strong>.
        </p>
        <form action={logout}>
          <button className="border border-line px-4 py-2 font-semibold text-ink hover:border-ink">Sair</button>
        </form>
      </div>
      <NameForm name={me.name} />
      <PasswordForm />
    </>
  );
}
