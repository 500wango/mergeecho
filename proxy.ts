import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  isLocale,
  localeCookieName,
  type Locale,
} from "@/lib/i18n/config";
import { negotiateLocale } from "@/lib/i18n/negotiate-locale";

function resolveLocale(req: NextRequest): Locale {
  const fromCookie = req.cookies.get(localeCookieName)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  return negotiateLocale(req.headers.get("accept-language"));
}

function withLocaleCookie(res: NextResponse, locale: Locale, hadCookie: boolean) {
  if (!hadCookie) {
    res.cookies.set(localeCookieName, locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return res;
}

// This is an optimistic redirect only. Every page, route handler, and Server
// Action still verifies the session and resource access on the server.
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hadCookie = req.cookies.has(localeCookieName);
  const locale = resolveLocale(req);

  const isAuthRoute = pathname.startsWith("/login");
  const isApiAuthRoute = pathname.startsWith("/api/auth");
  const isPublicRoute =
    pathname === "/" ||
    pathname.startsWith("/tools") ||
    pathname.startsWith("/changelog") ||
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/terms") ||
    pathname.startsWith("/pricing") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/public");

  if (isApiAuthRoute || isPublicRoute) {
    return withLocaleCookie(NextResponse.next(), locale, hadCookie);
  }

  const hasSession =
    req.cookies.has("__Secure-authjs.session-token") ||
    req.cookies.has("authjs.session-token");

  if (isAuthRoute) {
    const res = hasSession
      ? NextResponse.redirect(new URL("/dashboard", req.url))
      : NextResponse.next();
    return withLocaleCookie(res, locale, hadCookie);
  }

  if (!hasSession) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return withLocaleCookie(NextResponse.redirect(loginUrl), locale, hadCookie);
  }

  return withLocaleCookie(NextResponse.next(), locale, hadCookie);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
