import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/auth";
import { hashToken } from "@/lib/apiToken";
import { checkRateLimit, RATE_LIMITS, requestIp } from "@/lib/rateLimit";
import { hasApiScope, requiredApiScope } from "@/lib/apiScopes";

export type ApiAuthContext = { userId: string; scopes: string[] };

function err(error: string, status: number, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Auth for every /api/v1 route: session cookie, Bearer PAT, or Bearer OAuth token. */
export async function requireApiUser(req: NextRequest): Promise<ApiAuthContext | NextResponse> {
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  let ctx: ApiAuthContext | null = null;

  if (bearer) {
    const hash = hashToken(bearer);

    const oauth = await prisma.oAuthToken.findUnique({ where: { accessTokenHash: hash } });
    if (oauth) {
      if (oauth.revokedAt || oauth.accessExpiresAt < new Date()) return err("invalid_token", 401);
      ctx = { userId: oauth.userId, scopes: oauth.scope.split(",") };
    } else {
      const pat = await prisma.apiToken.findUnique({ where: { tokenHash: hash } });
      if (!pat || pat.revokedAt || (pat.expiresAt && pat.expiresAt < new Date())) {
        return err("invalid_token", 401);
      }
      prisma.apiToken.update({ where: { id: pat.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
      ctx = { userId: pat.userId, scopes: pat.scopes.split(",") };
    }
  } else {
    const userId = await getCurrentUserId();
    if (!userId) return err("unauthorized", 401);
    ctx = { userId, scopes: ["*"] };
  }

  // Scope enforcement is centralized so newly-added API v1 handlers cannot
  // accidentally omit authorization checks. Session cookies remain full-access.
  const requiredScope = requiredApiScope(req.method);
  if (!hasApiScope(ctx.scopes, requiredScope)) return err("insufficient_scope", 403, { required_scope: requiredScope });

  const ip = requestIp(req);
  const limits = [checkRateLimit(`user:${ctx.userId}`, RATE_LIMITS.perUser.limit, RATE_LIMITS.perUser.windowSeconds)];
  if (ip !== "untrusted-proxy") limits.push(checkRateLimit(`ip:${ip}`, RATE_LIMITS.perIp.limit, RATE_LIMITS.perIp.windowSeconds));
  const results = await Promise.all(limits);
  if (results.some((limit) => !limit.allowed)) {
    return err("rate_limit_exceeded", 429, { retry_after: RATE_LIMITS.perIp.windowSeconds });
  }

  return ctx;
}

export function hasScope(ctx: ApiAuthContext, scope: string): boolean {
  return ctx.scopes.includes("*") || ctx.scopes.includes(scope);
}

export function requireScope(ctx: ApiAuthContext, scope: string): NextResponse | null {
  return hasScope(ctx, scope) ? null : err("insufficient_scope", 403);
}
