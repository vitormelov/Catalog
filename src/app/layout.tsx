import type { Metadata, Viewport } from "next";
import { Archivo, Dela_Gothic_One } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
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

// cover: a barra de baixo ocupa até a borda e respeita a área do gesto do iPhone
export const viewport: Viewport = { themeColor: "#171b48", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${dela.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-20 border-b-4 border-sun bg-night">
          <div className="mx-auto max-w-6xl flex h-12 items-stretch gap-6 px-4 lg:h-16">
            <Link href="/" className="flex items-center">
              <Logo className="text-[25px] lg:text-[30px]" />
            </Link>
            <Suspense fallback={null}>
              <Menu />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 lg:py-8">{children}</main>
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
