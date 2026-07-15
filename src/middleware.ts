export { default } from "next-auth/middleware";

// Protects page routes only. API routes handle their own 401s via
// requireUserId() — a middleware redirect would turn a JSON call into an
// HTML redirect response, which breaks fetch() callers.
export const config = {
  matcher: [
    "/((?!api|login|register|_next/static|_next/image|favicon.ico).*)",
  ],
};
