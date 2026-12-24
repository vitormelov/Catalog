"use client";

import { useRef, useState } from "react";

/** Escolhe uma imagem por arquivo ou link; envia para /api/upload e devolve o caminho salvo */
export function ImagePicker({ value, onChange }: { value: string | null; onChange: (path: string | null) => void }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const send = async (body: BodyInit, json: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/upload", { method: "POST", body, headers: json ? { "Content-Type": "application/json" } : undefined });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falhou.");
      onChange(data.path);
      setLink("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não deu para salvar a imagem.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            // colar uma imagem direto (print da tela)
            const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
            if (file) {
              e.preventDefault();
              const fd = new FormData();
              fd.append("file", file);
              void send(fd, false);
            }
          }}
          placeholder="Cole o link ou o print (Ctrl+V)"
          className="min-w-0 flex-1 max-sm:basis-full border border-line px-3 py-2 text-sm text-ink"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => (link.trim() ? send(JSON.stringify({ url: link.trim() }), true) : setError("Cole um link primeiro."))}
          className="border border-line px-3 text-sm text-ink hover:border-accent disabled:opacity-50"
        >
          Usar link
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="border border-line px-3 text-sm text-ink hover:border-accent disabled:opacity-50"
        >
          {busy ? "Enviando…" : "Arquivo"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const fd = new FormData();
            fd.append("file", f);
            void send(fd, false);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {value && (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="h-16 border border-line object-cover" />
          <button type="button" onClick={() => onChange(null)} className="text-sm text-faint hover:text-danger">Remover imagem</button>
        </div>
      )}
    </div>
  );
}
