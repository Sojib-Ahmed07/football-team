import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

/**
 * Most pages are public (read-only for visitors). Only the admin tools below need login.
 * Pages still hide their edit controls from visitors, and every server action checks
 * `requireAdmin()` itself, so this list is about navigation, not security on its own.
 */
const ADMIN_ONLY = ["/teams", "/rules"];

const isAdminOnly = (pathname: string) => ADMIN_ONLY.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const loggedIn = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login") {
    return loggedIn ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (!loggedIn && isAdminOnly(pathname)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Skip static files and PWA assets (they contain no data).
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|icons/|manifest.webmanifest|sw.js|offline.html).*)",
  ],
};
