import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateToken, hashToken } from "@/lib/apiToken";

export const dynamic = "force-dynamic";

const ACCESS_TTL_MS = 60 * 60 * 1000; // 1h
const REFRESH_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90d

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
  if (!client || !clientSecret || hashToken(clientSecret) !== client.clientSecretHash) {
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
    await prisma.oAuthAuthorization.update({ where: { code }, data: { usedAt: new Date() } });
    return NextResponse.json(await issue(client.id, authz.userId, authz.scope, true));
  }

  if (grantType === "refresh_token") {
    const refreshToken = form.refresh_token as string | undefined;
    const hash = refreshToken ? hashToken(refreshToken) : "";
    const existing = await prisma.oAuthToken.findUnique({ where: { refreshTokenHash: hash } });
    if (!existing || existing.revokedAt || !existing.refreshExpiresAt || existing.refreshExpiresAt < new Date()) {
      return NextResponse.json({ error: "invalid_grant" }, { status: 400 });
    }
    await prisma.oAuthToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } });
    return NextResponse.json(await issue(client.id, existing.userId, existing.scope, true));
  }

  if (grantType === "client_credentials") {
    // Only valid for a client's own owner account — no third-party user data access.
    if (!client.ownerUserId) return NextResponse.json({ error: "unauthorized_client" }, { status: 400 });
    return NextResponse.json(await issue(client.id, client.ownerUserId, form.scope ?? "*", false));
  }

  return NextResponse.json({ error: "unsupported_grant_type" }, { status: 400 });
}
