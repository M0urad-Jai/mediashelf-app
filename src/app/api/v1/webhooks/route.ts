import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import crypto from "crypto";
import { validatePublicHttpUrl } from "@/lib/security/outboundUrl";

export const dynamic = "force-dynamic";

const VALID_EVENTS = new Set([
  "item.watched",
  "rating.updated",
  "collection.updated",
  "watchlist.updated",
  "library.updated",
]);

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const hooks = await prisma.webhook.findMany({
    where: { userId: auth.userId },
    select: { id: true, url: true, events: true, active: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(hooks.map((h) => ({ ...h, events: h.events.split(",") })));
}

// POST /api/v1/webhooks { url, events: string[] }
// Returns the signing secret once — verify deliveries with HMAC-SHA256
// over the raw body, sent as the X-Webhook-Signature header.
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const url = typeof body.url === "string" ? body.url : "";
  const events: string[] = Array.isArray(body.events) ? body.events.filter((e: string) => VALID_EVENTS.has(e)) : [];

  if (!url || !/^https?:\/\//.test(url)) return NextResponse.json({ error: "valid url is required" }, { status: 400 });
  try { await validatePublicHttpUrl(url); } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook destination is not allowed." }, { status: 400 });
  }
  if (events.length === 0) {
    return NextResponse.json({ error: `events must include at least one of: ${[...VALID_EVENTS].join(", ")}` }, { status: 400 });
  }

  const secret = crypto.randomBytes(24).toString("hex");
  const hook = await prisma.webhook.create({ data: { userId: auth.userId, url, events: events.join(","), secret } });

  return NextResponse.json({ id: hook.id, url: hook.url, events, secret }, { status: 201 });
}
