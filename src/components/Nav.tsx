"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  ["/", "Biblioteca"],
  ["/personagens", "Personagens"],
  ["/rankings", "Rankings"],
  ["/graficos", "Gráficos"],
  ["/cenas", "Cenas"],
  ["/listas", "Listas"],
  ["/gastos", "Gastos"],
  ["/amigos", "Amigos"],
  ["/buscar", "Adicionar"],
  ["/conta", "Conta"],
] as const;

// na barra de baixo do celular; o resto fica em "Mais"
const MAIN = ["/", "/personagens", "/rankings", "/buscar"];

export function ActiveNav({ name, requests }: { name: string; requests: number }) {
  const path = usePathname();
  // guarda a página em que o "Mais" foi aberto: ao trocar de página ele fecha sozinho
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isOn = (href: string) =>
    href === "/" ? path === "/" || path.startsWith("/obra") : path.startsWith(href) || (href === "/amigos" && path.startsWith("/u/"));
  const badge = requests > 0 && (
    <span aria-label={`${requests} ${requests === 1 ? "pedido" : "pedidos"}`} className="ml-1.5 min-w-5 rounded-full bg-brick px-1.5 text-center text-sm font-bold text-white">
      {requests}
    </span>
  );
  const more = LINKS.filter(([href]) => !MAIN.includes(href));
  const tab = (on: boolean) => `label flex h-14 flex-auto items-center justify-center text-[15px] ${on ? "bg-sun text-coal" : "text-white"}`;

  return (
    <>
      <nav aria-label="Menu" className="hidden h-full flex-1 items-stretch whitespace-nowrap lg:flex">
        {LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={isOn(href) ? "page" : undefined}
            title={href === "/conta" ? `Sua conta, ${name}` : undefined}
            className={`label flex h-full shrink-0 items-center px-2 text-[17px] xl:px-3 ${isOn(href) ? "bg-sun text-coal" : "text-white hover:bg-[#2b3075]"} ${href === "/buscar" ? "ml-auto" : ""}`}
          >
            {label}
            {href === "/amigos" && badge}
          </Link>
        ))}
      </nav>

      {open && <div aria-hidden className="fixed inset-0 bg-coal/70 lg:hidden" onClick={() => setOpenAt(null)} />}
      <nav aria-label="Menu" className="fixed inset-x-0 bottom-0 border-t-4 border-sun bg-night pb-[env(safe-area-inset-bottom)] lg:hidden">
        {open && (
          <div id="menu-mais" className="grid grid-cols-2 border-b border-[#474c97]">
            {more.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpenAt(null)}
                aria-current={isOn(href) ? "page" : undefined}
                className={`label flex h-14 items-center px-5 text-lg ${isOn(href) ? "bg-sun text-coal" : "text-white"}`}
              >
                {label}
                {href === "/amigos" && badge}
              </Link>
            ))}
          </div>
        )}
        <div className="mx-auto flex max-w-xl">
          {LINKS.filter(([href]) => MAIN.includes(href)).map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpenAt(null)} aria-current={isOn(href) ? "page" : undefined} className={tab(isOn(href))}>
              {label}
            </Link>
          ))}
          <button aria-expanded={open} aria-controls="menu-mais" onClick={() => setOpenAt(open ? null : path)} className={tab(more.some(([href]) => isOn(href)))}>
            Mais
            {badge}
          </button>
        </div>
      </nav>
    </>
  );
}
