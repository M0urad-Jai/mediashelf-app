import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, resolveMediaItems } from "@/lib/sync";
import { toTraktEnvelope } from "@/lib/trakt";
import { fireWebhook } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// GET /api/v1/sync/collection — every item in the user's library ("owned").
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const items = await prisma.mediaItem.findMany({ where: { userId: auth.userId }, orderBy: { createdAt: "desc" } });
  return NextResponse.json(items.map((i) => ({ collected_at: i.createdAt, ...toTraktEnvelope(i) })));
}

// POST /api/v1/sync/collection { movies: [...], shows: [...], ... } — add/create items.
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const entries = parseSyncBody(await req.json().catch(() => ({})));
  const resolved = await resolveMediaItems(auth.userId, entries);
  await Promise.all(resolved.map(({ item }) => fireWebhook(auth.userId, "collection.updated", { id: item.id })));

  const added: Record<string, number> = {};
  for (const { entry } of resolved) added[entry.type] = (added[entry.type] ?? 0) + 1;
  return NextResponse.json({ added, not_found: { movies: [], shows: [] } });
}
