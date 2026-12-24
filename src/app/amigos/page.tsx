import Link from "next/link";
import { Suspense } from "react";
import { AcceptButton, AddFriendForm, RemoveFriendButton } from "@/components/Friends";
import { Empty } from "@/components/Tabs";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default function AmigosPage() {
  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl">Amigos</h1>
      <Suspense fallback={<div className="h-96 animate-pulse bg-hole" />}>
        <Amigos />
      </Suspense>
    </div>
  );
}

const person = { select: { id: true, username: true, name: true } };

async function Amigos() {
  const me = await requireUser();
  const rows = await db.friendship.findMany({ where: { OR: [{ fromId: me.id }, { toId: me.id }] }, include: { from: person, to: person }, orderBy: { createdAt: "desc" } });
  const received = rows.filter((r) => !r.accepted && r.toId === me.id);
  const sent = rows.filter((r) => !r.accepted && r.fromId === me.id);
  const friends = rows
    .filter((r) => r.accepted)
    .map((r) => (r.fromId === me.id ? r.to : r.from))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <p className="max-w-2xl text-lg text-soft">
        Seu usuário é <strong className="text-accent">@{me.username}</strong>. Amigos veem os rankings, as tier lists e as listas um do outro. Gastos, resenhas e anotações ficam só com você.
      </p>
      <AddFriendForm />

      {received.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Pedidos recebidos</h2>
          <ul className="space-y-1.5">
            {received.map((r) => (
              <Person key={r.id} user={r.from}>
                <AcceptButton id={r.id} />
                <RemoveFriendButton userId={r.from.id} label="Recusar" />
              </Person>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-bold">Seus amigos</h2>
        {friends.length === 0 ? (
          <Empty text="Nenhum amigo por aqui ainda. Mande um pedido pelo usuário dele." />
        ) : (
          <ul className="space-y-1.5">
            {friends.map((u) => (
              <Person key={u.id} user={u} href={`/u/${u.username}`}>
                <RemoveFriendButton userId={u.id} label="Desfazer" ask={`Desfazer a amizade com ${u.name}? Vocês deixam de ver os rankings um do outro.`} />
              </Person>
            ))}
          </ul>
        )}
      </section>

      {sent.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Pedidos enviados</h2>
          <ul className="space-y-1.5">
            {sent.map((r) => (
              <Person key={r.id} user={r.to}>
                <RemoveFriendButton userId={r.to.id} label="Cancelar" />
              </Person>
            ))}
          </ul>
        </section>
      )}

      <p>
        <Link href={`/u/${me.username}`} className="text-accent underline">Ver meu perfil como meus amigos veem</Link>
      </p>
    </>
  );
}

function Person({ user, href, children }: { user: { name: string; username: string }; href?: string; children: React.ReactNode }) {
  const who = (
    <>
      <span className="block truncate text-lg font-bold text-ink">{user.name}</span>
      <span className="block truncate text-sm text-faint">@{user.username}</span>
    </>
  );
  return (
    <li className="paper flex flex-wrap items-center gap-2 px-4 py-2.5">
      {href ? <Link href={href} className="min-w-0 flex-1 hover:underline">{who}</Link> : <div className="min-w-0 flex-1">{who}</div>}
      {children}
    </li>
  );
}
