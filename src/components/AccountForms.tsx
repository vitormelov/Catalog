"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changeEmail, changeName, changePassword, login, register, type FormState } from "@/app/entrar/actions";

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="font-semibold text-ink">{label}</span>
      <input {...props} className="mt-1 w-full px-3 py-2 text-ink" />
      {hint && <span className="mt-1 block text-sm text-faint">{hint}</span>}
    </label>
  );
}

function Result({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="font-semibold text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="font-semibold text-ink">{state.ok}</p>;
  return null;
}

export function EnterForm({ creating, needsInvite }: { creating: boolean; needsInvite: boolean }) {
  const [state, action, pending] = useActionState(creating ? register : login, {});
  return (
    <form action={action} className="paper space-y-4 p-6">
      {creating && <Field label="E-mail" name="email" type="email" required maxLength={254} defaultValue={state.email} autoComplete="email" hint="Só você vê." />}
      <Field
        label={creating ? "Usuário" : "Usuário ou e-mail"}
        name="username"
        required
        maxLength={creating ? 21 : 254}
        defaultValue={state.username}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        hint={creating ? "De 3 a 20 letras sem acento, números ou _. É o nome que aparece para os amigos." : undefined}
      />
      <Field label="Senha" name="password" type="password" required autoComplete={creating ? "new-password" : "current-password"} hint={creating ? "Pelo menos 8 caracteres." : undefined} />
      {creating && <Field label="Repita a senha" name="confirm" type="password" required autoComplete="new-password" />}
      {creating && needsInvite && <Field label="Código de convite" name="invite" required autoComplete="off" />}
      <Result state={state} />
      <button disabled={pending} className="btn w-full px-4 py-2.5 font-semibold disabled:opacity-60">
        {pending ? "Um momento…" : creating ? "Criar conta" : "Entrar"}
      </button>
      <p className="text-center text-soft">
        {creating ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
        <Link href={creating ? "/entrar" : "/entrar?nova=1"} className="font-semibold text-accent underline">
          {creating ? "Entrar" : "Criar conta"}
        </Link>
      </p>
    </form>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(changeName, {});
  return (
    <form action={action} className="paper space-y-4 p-6">
      <Field label="Nome que aparece para os amigos" name="name" required maxLength={40} defaultValue={name} key={name} autoComplete="nickname" />
      <Result state={state} />
      <button disabled={pending} className="btn px-4 py-2 font-semibold disabled:opacity-60">Salvar nome</button>
    </form>
  );
}

export function EmailForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(changeEmail, {});
  return (
    <form action={action} className="paper space-y-4 p-6">
      <Field label="E-mail" name="email" type="email" required maxLength={254} defaultValue={state.email ?? email} autoComplete="email" hint="Só você vê." />
      <Field label="Sua senha, para confirmar" name="current" type="password" required autoComplete="current-password" />
      <Result state={state} />
      <button disabled={pending} className="btn px-4 py-2 font-semibold disabled:opacity-60">Salvar e-mail</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="paper space-y-4 p-6">
      <Field label="Senha atual" name="current" type="password" required autoComplete="current-password" />
      <Field label="Senha nova" name="password" type="password" required autoComplete="new-password" hint="Pelo menos 8 caracteres." />
      <Field label="Repita a senha nova" name="confirm" type="password" required autoComplete="new-password" />
      <Result state={state} />
      <button disabled={pending} className="btn px-4 py-2 font-semibold disabled:opacity-60">Trocar senha</button>
    </form>
  );
}
