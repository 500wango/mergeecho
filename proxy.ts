import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// This is an optimistic redirect only. Every page, route handler, and Server
// Action still verifies the session and resource access on the server.
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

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
    return NextResponse.next();
  }

  const hasSession =
    req.cookies.has("__Secure-authjs.session-token") ||
    req.cookies.has("authjs.session-token");

  if (isAuthRoute) {
    return hasSession
      ? NextResponse.redirect(new URL("/dashboard", req.url))
      : NextResponse.next();
  }

  if (!hasSession) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
