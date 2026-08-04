import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { generateToken } from "@/lib/apiToken";
import crypto from "crypto";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const clients = await prisma.oAuthClient.findMany({
    where: { ownerUserId: auth },
    select: { id: true, name: true, clientId: true, redirectUris: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ clients });
}

// POST /api/v1/oauth/clients { name, redirectUris: string[] }
// Returns the client secret once, in plaintext — it's never retrievable again.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const redirectUris: string[] = Array.isArray(body.redirectUris) ? body.redirectUris : [];
  if (!name || redirectUris.length === 0) {
    return NextResponse.json({ error: "name and redirectUris are required" }, { status: 400 });
  }

  const clientId = crypto.randomBytes(12).toString("hex");
  const { raw: clientSecret, hash } = generateToken("sec");

  const client = await prisma.oAuthClient.create({
    data: { ownerUserId: auth, name, clientId, clientSecretHash: hash, redirectUris: redirectUris.join(",") },
  });

  return NextResponse.json(
    { id: client.id, name, clientId, clientSecret, redirectUris },
    { status: 201 }
  );
}
