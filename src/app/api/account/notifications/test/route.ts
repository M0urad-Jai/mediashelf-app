import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { decryptNullable } from "@/lib/crypto";
import { sendNtfyNotification } from "@/lib/ntfy";

export const dynamic = "force-dynamic";

// POST /api/account/notifications/test — sends one push right now using
// either the settings already saved for this account, or an unsaved
// draft passed in the body (so the "Send test" button in Settings works
// before the person has clicked Save).
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));

  let serverUrl: string | null;
  let topic: string | null;
  let authToken: string | null;

  if ("ntfyTopic" in body) {
    serverUrl = body.ntfyServerUrl ? String(body.ntfyServerUrl).trim() : null;
    topic = body.ntfyTopic ? String(body.ntfyTopic).trim() : null;
    authToken = body.ntfyAuthToken ? String(body.ntfyAuthToken).trim() : null;
  } else {
    const user = await prisma.user.findUnique({
      where: { id: auth },
      select: { ntfyServerUrl: true, ntfyTopic: true, ntfyAuthToken: true },
    });
    serverUrl = user?.ntfyServerUrl ?? null;
    topic = user?.ntfyTopic ?? null;
    authToken = decryptNullable(user?.ntfyAuthToken ?? null);
  }

  if (!topic) {
    return NextResponse.json({ error: "Enter a topic first." }, { status: 400 });
  }

  const result = await sendNtfyNotification({
    config: { serverUrl, topic, authToken },
    title: "MediaShelf test notification",
    message: "If you can see this, calendar push notifications are wired up correctly.",
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error || "Couldn't send that." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
