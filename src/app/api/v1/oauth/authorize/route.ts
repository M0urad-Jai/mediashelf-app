import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";

export const dynamic = "force-dynamic";

/** Parse the JSON-encoded redirectUris array. Falls back to empty for old rows. */
function parseRedirects(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === "string") : [];
  } catch {
    return [];
  }
}

// GET /api/v1/oauth/authorize?client_id=...&redirect_uri=...&scope=...
// Returns the client's public info for a consent screen to render.
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("client_id");
  const redirectUri = searchParams.get("redirect_uri");
  const client = clientId ? await prisma.oAuthClient.findUnique({ where: { clientId } }) : null;

  if (!client || !redirectUri || !parseRedirects(client.redirectUris).includes(redirectUri)) {
    return NextResponse.json({ error: "invalid_client_or_redirect_uri" }, { status: 400 });
  }

  return NextResponse.json({
    client: { name: client.name, clientId: client.clientId },
    scope: searchParams.get("scope") ?? "*",
  });
}

// POST /api/v1/oauth/authorize { client_id, redirect_uri, scope? }
// Called after the signed-in user approves the consent screen; issues a
// 10-minute authorization code for the client to exchange at /oauth/token.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const clientId = typeof body.client_id === "string" ? body.client_id : "";
  const redirectUri = typeof body.redirect_uri === "string" ? body.redirect_uri : "";
  const scope = typeof body.scope === "string" ? body.scope : "*";

  const client = await prisma.oAuthClient.findUnique({ where: { clientId } });
  if (!client || !parseRedirects(client.redirectUris).includes(redirectUri)) {
    return NextResponse.json({ error: "invalid_client_or_redirect_uri" }, { status: 400 });
  }

  const auth_ = await prisma.oAuthAuthorization.create({
    data: { clientId: client.id, userId: auth, redirectUri, scope, expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
  });

  return NextResponse.json({ code: auth_.code, redirect_uri: redirectUri });
}
