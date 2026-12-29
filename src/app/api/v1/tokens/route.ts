import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { generateToken } from "@/lib/apiToken";

export const dynamic = "force-dynamic";

// GET /api/v1/tokens — list this user's personal access tokens (hashes never returned)
export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const tokens = await prisma.apiToken.findMany({
    where: { userId: auth },
    select: { id: true, name: true, scopes: true, lastUsedAt: true, expiresAt: true, revokedAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ tokens });
}

// POST /api/v1/tokens { name, scopes?: string[], expiresInDays? }
// The raw token is returned once and never stored — save it now.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim() : "API Token";
  const allowedScopes = new Set(["read", "write", "*"]);
  const requested = Array.isArray(body.scopes) && body.scopes.length ? body.scopes : ["read"];
  if (requested.some((scope: unknown) => typeof scope !== "string" || !allowedScopes.has(scope)) || (requested.includes("*") && requested.length > 1)) {
    return NextResponse.json({ error: "scopes must contain read, write, or * (not combined with other scopes)" }, { status: 400 });
  }
  const scopes: string[] = [...new Set(requested as string[])];
  if (body.expiresInDays !== undefined && (!Number.isInteger(body.expiresInDays) || body.expiresInDays < 1 || body.expiresInDays > 3650)) {
    return NextResponse.json({ error: "expiresInDays must be an integer between 1 and 3650" }, { status: 400 });
  }
  const expiresAt = typeof body.expiresInDays === "number" ? new Date(Date.now() + body.expiresInDays * 86400000) : null;

  const { raw, hash } = generateToken("msk");
  const token = await prisma.apiToken.create({
    data: { userId: auth, name, tokenHash: hash, scopes: scopes.join(","), expiresAt },
  });

  return NextResponse.json({ id: token.id, name: token.name, token: raw, scopes, expiresAt }, { status: 201 });
}
