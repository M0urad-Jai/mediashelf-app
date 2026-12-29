import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateToken, hashToken } from "@/lib/apiToken";
import crypto from "crypto";

export const dynamic = "force-dynamic";

const ACCESS_TTL_MS = 60 * 60 * 1000; // 1h
const REFRESH_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90d

/** Constant-time hex string comparison. Both must be the same length to avoid
 *  the early-return that would itself leak the length. */
function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

function issue(clientId: string, userId: string, scope: string, refresh: boolean) {
  const access = generateToken("mat");
  const refreshTok = refresh ? generateToken("mrt") : null;
  return prisma.oAuthToken
    .create({
      data: {
        clientId,
        userId,
        scope,
        accessTokenHash: access.hash,
        refreshTokenHash: refreshTok?.hash,
        accessExpiresAt: new Date(Date.now() + ACCESS_TTL_MS),
        refreshExpiresAt: refreshTok ? new Date(Date.now() + REFRESH_TTL_MS) : null,
      },
    })
    .then(() => ({
      access_token: access.raw,
      token_type: "Bearer",
      expires_in: ACCESS_TTL_MS / 1000,
      refresh_token: refreshTok?.raw,
      scope,
    }));
}

export async function POST(req: NextRequest) {
  const form = await req.json().catch(() => ({}));
  const grantType = form.grant_type;
  const clientId = form.client_id as string | undefined;
  const clientSecret = form.client_secret as string | undefined;

  const client = clientId ? await prisma.oAuthClient.findUnique({ where: { clientId } }) : null;
  if (!client || !clientSecret || !safeEqualHex(hashToken(clientSecret), client.clientSecretHash)) {
    return NextResponse.json({ error: "invalid_client" }, { status: 401 });
  }

  if (grantType === "authorization_code") {
    const code = form.code as string | undefined;
    const authz = code ? await prisma.oAuthAuthorization.findUnique({ where: { code } }) : null;
    if (!authz || authz.clientId !== client.id || authz.usedAt || authz.expiresAt < new Date()) {
      return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    }
    if (authz.redirectUri !== form.redirect_uri) {
      return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    }
    const consumed = await prisma.oAuthAuthorization.updateMany({
      where: { code: authz.code, clientId: client.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (consumed.count !== 1) return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    return NextResponse.json(await issue(client.id, authz.userId, authz.scope, true));
  }

  if (grantType === "refresh_token") {
    const refreshToken = form.refresh_token as string | undefined;
    const hash = refreshToken ? hashToken(refreshToken) : "";
    const existing = await prisma.oAuthToken.findUnique({ where: { refreshTokenHash: hash } });
    if (!existing || existing.clientId !== client.id || existing.revokedAt || !existing.refreshExpiresAt || existing.refreshExpiresAt < new Date()) {
      return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    }
    const rotated = await prisma.oAuthToken.updateMany({
      where: { id: existing.id, clientId: client.id, revokedAt: null, refreshTokenHash: hash, refreshExpiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (rotated.count !== 1) return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    return NextResponse.json(await issue(client.id, existing.userId, existing.scope, true));
  }

  if (grantType === "client_credentials") {
    // Only valid for a client's own owner account — no third-party user data access.
    // Scope is fixed to a read-only set; the client cannot request arbitrary
    // scopes via the token endpoint. (Allowing form.scope ?? "*" was a scope-
    // upgrade bug — a client could mint a token with permissions beyond what
    // its registration was for. The schema doesn't store per-client scopes,
    // so we hardcode the safe default for client_credentials.)
    if (!client.ownerUserId) return NextResponse.json({ error: "unauthorized_client" }, { status: 400 });
    return NextResponse.json(await issue(client.id, client.ownerUserId, "read", false));
  }

  return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400 });
}
