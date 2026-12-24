import type { Metadata } from "next";
import { Archivo, Dela_Gothic_One } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { ActiveNav } from "@/components/Nav";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });
// letreiro: tem latim e japonês, então os títulos originais usam a mesma letra
const dela = Dela_Gothic_One({ weight: "400", variable: "--font-dela", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Catalog",
  description: "Notas, tiers e listas de animes e mangás, para comparar com os amigos",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${dela.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-20 border-b-4 border-sun bg-night">
          <div className="mx-auto max-w-6xl px-4 sm:flex sm:h-16 sm:items-stretch sm:gap-6">
            <Link href="/" className="font-display flex h-12 items-center text-[26px] text-white sm:h-full">
              Catalog
            </Link>
            <nav className="flex h-11 flex-1 items-stretch overflow-x-auto whitespace-nowrap [scrollbar-width:none] sm:h-full">
              <Suspense fallback={null}>
                <Menu />
              </Suspense>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}

async function Menu() {
  const me = await getUser();
  if (!me) return null;
  const requests = await db.friendship.count({ where: { toId: me.id, accepted: false } });
  return <ActiveNav name={me.name} requests={requests} />;
}
