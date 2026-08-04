import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { resolveMediaItems, SyncEntry } from "@/lib/sync";
import { toTraktEnvelope, RESOURCE_TO_TYPE } from "@/lib/trakt";

export const dynamic = "force-dynamic";

// GET /api/v1/sync/playback — items with in-progress playback (percent complete).
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const items = await prisma.mediaItem.findMany({
    where: { userId: auth.userId, status: "IN_PROGRESS", progress: { not: null } },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json(
    items.map((i) => ({
      id: i.id,
      progress: i.totalUnits ? Math.min(100, ((i.progress ?? 0) / i.totalUnits) * 100) : i.progress,
      paused_at: i.updatedAt,
      ...toTraktEnvelope(i),
    }))
  );
}

// POST /api/v1/sync/playback { ids?, title?, year?, type: "movies"|"shows"|..., progress, totalUnits? }
// Upserts playback progress for a single item. `type` uses the same
// resource-plural names as every other /sync endpoint (e.g. "movies").
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const type = RESOURCE_TO_TYPE[body.type] ?? body.type; // also accept the raw enum for back-compat
  if (!type) return NextResponse.json({ error: "type is required" }, { status: 400 });

  const entry: SyncEntry = { ids: body.ids, title: body.title, year: body.year, type };
  const [resolved] = await resolveMediaItems(auth.userId, [entry]);
  if (!resolved) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const item = await prisma.mediaItem.update({
    where: { id: resolved.item.id },
    data: {
      status: "IN_PROGRESS",
      progress: typeof body.progress === "number" ? body.progress : resolved.item.progress,
      totalUnits: typeof body.totalUnits === "number" ? body.totalUnits : resolved.item.totalUnits,
    },
  });

  return NextResponse.json({ id: item.id, progress: item.progress, totalUnits: item.totalUnits });
}
