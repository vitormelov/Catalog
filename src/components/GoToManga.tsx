"use client";

import { useRouter } from "next/navigation";

export function GoToManga({ mangas }: { mangas: { id: number; title: string }[] }) {
  const router = useRouter();
  if (mangas.length === 0) return null;
  return (
    <select
      defaultValue=""
      aria-label="Registrar compra de um mangá"
      onChange={(e) => e.target.value && router.push(`/obra/${e.target.value}#colecao`)}
      className="px-3 py-2 font-bold"
    >
      <option value="" disabled>Registrar compra…</option>
      {mangas.map((m) => (
        <option key={m.id} value={m.id}>{m.title}</option>
      ))}
    </select>
  );
}
