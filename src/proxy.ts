import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

// Só um atalho: sem cookie, vai direto para a entrada. Quem confere a sessão de verdade é requireUser()
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE) || request.nextUrl.pathname === "/entrar") return NextResponse.next();
  return NextResponse.redirect(new URL("/entrar", request.url));
}

export const config = { matcher: ["/((?!api/|_next/|.*\\.\\w+$).*)"] };
