"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Biblioteca"],
  ["/personagens", "Personagens"],
  ["/rankings", "Rankings"],
  ["/cenas", "Cenas"],
  ["/listas", "Listas"],
  ["/gastos", "Gastos"],
  ["/amigos", "Amigos"],
  ["/buscar", "Adicionar"],
  ["/conta", "Conta"],
] as const;

export function ActiveNav({ name, requests }: { name: string; requests: number }) {
  const path = usePathname();
  return (
    <>
      {LINKS.map(([href, label]) => {
        const on =
          href === "/" ? path === "/" || path.startsWith("/obra") : path.startsWith(href) || (href === "/amigos" && path.startsWith("/u/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            title={href === "/conta" ? `Sua conta, ${name}` : undefined}
            className={`label flex h-full shrink-0 items-center px-3 text-[17px] ${on ? "bg-sun text-coal" : "text-white hover:bg-[#2b3075]"} ${href === "/buscar" ? "sm:ml-auto" : ""}`}
          >
            {label}
            {href === "/amigos" && requests > 0 && (
              <span aria-label={`${requests} ${requests === 1 ? "pedido" : "pedidos"}`} className="ml-1.5 min-w-5 rounded-full bg-brick px-1.5 text-center text-sm font-bold text-white">
                {requests}
              </span>
            )}
          </Link>
        );
      })}
    </>
  );
}
