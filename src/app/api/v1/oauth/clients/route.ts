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
  return NextResponse.json({
    clients: clients.map((c) => {
      let uris: string[] = [];
      try {
        const parsed = JSON.parse(c.redirectUris);
        uris = Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === "string") : [];
      } catch {
        uris = [];
      }
      return { id: c.id, name: c.name, clientId: c.clientId, redirectUris: uris, createdAt: c.createdAt };
    }),
  });
}

// POST /api/v1/oauth/clients { name, redirectUris: string[] }
// Returns the client secret once, in plaintext — it's never retrievable again.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  const rawUris: unknown[] = Array.isArray(body.redirectUris) ? body.redirectUris : [];
  // Validate each URI is a parseable absolute http/https URL with no comma in
  // it. A comma in a stored URI was the open-redirect vector — the previous
  // comma-joined storage let one registered URI smuggle extra un-registered
  // ones into the .split(",").includes() lookup.
  const redirectUris = rawUris
    .filter((u): u is string => typeof u === "string" && u.length > 0 && !u.includes(","))
    .map((u) => {
      try {
        const parsed = new URL(u);
        const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
        if (parsed.username || parsed.password || parsed.hash) return null;
        return parsed.protocol === "https:" || (parsed.protocol === "http:" && loopback) ? parsed.toString() : null;
      } catch {
        return null;
      }
    })
    .filter((u): u is string => u !== null);

  if (!name || redirectUris.length === 0) {
    return NextResponse.json({ error: "name and at least one valid HTTPS (or loopback HTTP) redirectUri are required" }, { status: 400 });
  }

  const clientId = crypto.randomBytes(12).toString("hex");
  const { raw: clientSecret, hash } = generateToken("sec");

  // Store as JSON array (not comma-joined) to make the .split(",") redirect
  // bypass structurally impossible.
  const client = await prisma.oAuthClient.create({
    data: { ownerUserId: auth, name, clientId, clientSecretHash: hash, redirectUris: JSON.stringify(redirectUris) },
  });

  return NextResponse.json(
    { id: client.id, name, clientId, clientSecret, redirectUris },
    { status: 201 }
  );
}
