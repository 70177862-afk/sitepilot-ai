import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/audits",
  "/monitoring",
  "/analytics",
  "/issues",
  "/performance",
  "/responsive",
  "/accessibility",
  "/seo",
  "/reports",
  "/runs",
  "/evidence",
  "/settings",
  "/profile",
  "/security",
];

const SESSION_COOKIE_NAMES = [
  "__Secure-better-auth.session_token",
  "better-auth.session_token",
  "__Secure-better-auth-session_token",
  "better-auth-session_token",
];

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) => Boolean(request.cookies.get(name)?.value));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !hasSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/audits/:path*",
    "/monitoring/:path*",
    "/analytics/:path*",
    "/issues/:path*",
    "/performance/:path*",
    "/responsive/:path*",
    "/accessibility/:path*",
    "/seo/:path*",
    "/reports/:path*",
    "/runs/:path*",
    "/evidence/:path*",
    "/settings/:path*",
    "/profile/:path*",
    "/security/:path*",
  ],
};
