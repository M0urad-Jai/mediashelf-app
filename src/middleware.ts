import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";

// Protects page routes only. API routes handle their own 401s via
// requireUserId() — a middleware redirect would turn a JSON call into an
// HTML redirect response, which breaks fetch() callers.

// Reachable by anyone, signed in or not — a verification link mailed to
// someone may be opened on a device/browser where they aren't signed in.
const PUBLIC_ROUTES = ["/verify-email"];

// Only reachable when signed OUT. An already-authenticated user hitting
// these gets bounced to the app instead of being shown a login/register
// form for an account they're already in.
const AUTH_ONLY_ROUTES = ["/login", "/register"];

function matchesRoute(pathname: string, routes: string[]): boolean {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (matchesRoute(pathname, PUBLIC_ROUTES)) {
    return NextResponse.next();
  }

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  const isAuthOnlyRoute = matchesRoute(pathname, AUTH_ONLY_ROUTES);

  if (isAuthOnlyRoute) {
    if (token) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
