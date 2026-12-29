import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { encryptNullable, decryptNullable } from "@/lib/crypto";
import { validatePublicHttpUrl } from "@/lib/security/outboundUrl";

export const dynamic = "force-dynamic";

const SELECT = {
  notifyEnabled: true,
  ntfyServerUrl: true,
  ntfyTopic: true,
  ntfyAuthToken: true,
} as const;

function toPublic(user: { notifyEnabled: boolean; ntfyServerUrl: string | null; ntfyTopic: string | null; ntfyAuthToken: string | null }) {
  return {
    notifyEnabled: user.notifyEnabled,
    ntfyServerUrl: user.ntfyServerUrl,
    ntfyTopic: user.ntfyTopic,
    // The token only ever needs to round-trip back into this same settings
    // form for the owner who set it — same treatment as item notes.
    ntfyAuthToken: decryptNullable(user.ntfyAuthToken),
  };
}

export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({ where: { id: auth }, select: SELECT });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ settings: toPublic(user) });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if ("notifyEnabled" in body) data.notifyEnabled = !!body.notifyEnabled;
  if ("ntfyServerUrl" in body) {
    const serverUrl = body.ntfyServerUrl ? String(body.ntfyServerUrl).trim() : null;
    if (serverUrl) {
      try { await validatePublicHttpUrl(serverUrl); } catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid ntfy server URL." }, { status: 400 });
      }
    }
    data.ntfyServerUrl = serverUrl;
  }
  if ("ntfyTopic" in body) data.ntfyTopic = body.ntfyTopic ? String(body.ntfyTopic).trim() : null;
  if ("ntfyAuthToken" in body) data.ntfyAuthToken = encryptNullable(body.ntfyAuthToken ? String(body.ntfyAuthToken) : null);

  const user = await prisma.user.update({ where: { id: auth }, data, select: SELECT });
  return NextResponse.json({ settings: toPublic(user) });
}
