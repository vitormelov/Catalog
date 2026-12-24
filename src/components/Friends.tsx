"use client";

import { useActionState, useTransition } from "react";
import { acceptFriend, removeFriend, requestFriend } from "@/app/amigos/actions";

export function AddFriendForm() {
  const [state, action, pending] = useActionState(requestFriend, {});
  return (
    <form action={action} className="paper space-y-3 p-5">
      <label className="block font-semibold text-ink" htmlFor="amigo">Adicionar amigo</label>
      <div className="flex flex-wrap gap-2">
        <input
          id="amigo"
          name="username"
          defaultValue={state.username}
          placeholder="Usuário dele, sem o @"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={21}
          className="min-w-52 flex-1 px-3 py-2 text-ink"
        />
        <button disabled={pending} className="btn px-4 py-2 font-semibold disabled:opacity-60">{pending ? "Enviando…" : "Enviar pedido"}</button>
      </div>
      {state.error && <p role="alert" className="font-semibold text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="font-semibold text-ink">{state.ok}</p>}
    </form>
  );
}

export function AcceptButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button disabled={pending} onClick={() => start(() => acceptFriend(id))} className="btn px-4 py-1.5 font-semibold disabled:opacity-60">
      Aceitar
    </button>
  );
}

export function RemoveFriendButton({ userId, label, ask }: { userId: number; label: string; ask?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!ask || confirm(ask)) start(() => removeFriend(userId));
      }}
      className="border border-line px-3 py-1.5 text-soft hover:border-ink hover:text-ink disabled:opacity-60"
    >
      {label}
    </button>
  );
}
