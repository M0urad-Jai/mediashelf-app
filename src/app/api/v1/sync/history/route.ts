import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, resolveMediaItems } from "@/lib/sync";
import { toTraktEnvelope } from "@/lib/trakt";
import { parsePagination, paginated } from "@/lib/pagination";
import { fireWebhook } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// GET /api/v1/sync/history?page=&limit=&start_at=&end_at=
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const { skip, take, page, limit } = parsePagination(req, 50, 200);
  const startAt = searchParams.get("start_at");
  const endAt = searchParams.get("end_at");

  const where = {
    userId: auth.userId,
    ...(startAt || endAt
      ? { watchedAt: { ...(startAt && { gte: new Date(startAt) }), ...(endAt && { lte: new Date(endAt) }) } }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.watchHistory.findMany({ where, include: { mediaItem: true }, orderBy: { watchedAt: "desc" }, skip, take }),
    prisma.watchHistory.count({ where }),
  ]);

  return paginated(
    rows.map((r) => ({
      id: r.id,
      watched_at: r.watchedAt,
      action: r.action,
      season: r.seasonNumber,
      episode: r.episodeNumber,
      ...toTraktEnvelope(r.mediaItem),
    })),
    total,
    page,
    limit
  );
}

// POST /api/v1/sync/history { movies: [{ ids, watched_at? }], ... }
// Records a watch event and marks the item COMPLETED.
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const entries = parseSyncBody(await req.json().catch(() => ({})));
  const resolved = await resolveMediaItems(auth.userId, entries);

  await Promise.all(
    resolved.map(({ item, entry }) =>
      prisma.$transaction([
        prisma.watchHistory.create({
          data: {
            userId: auth.userId,
            mediaItemId: item.id,
            action: "watch",
            seasonNumber: entry.seasonNumber,
            episodeNumber: entry.episodeNumber,
            watchedAt: entry.watchedAt ? new Date(entry.watchedAt) : new Date(),
          },
        }),
        prisma.mediaItem.update({
          where: { id: item.id },
          data: {
            status: "COMPLETED",
            finishedAt: entry.watchedAt ? new Date(entry.watchedAt) : new Date(),
            rewatchCount: item.status === "COMPLETED" ? { increment: 1 } : undefined,
          },
        }),
      ])
    )
  );
  await Promise.all(resolved.map(({ item }) => fireWebhook(auth.userId, "item.watched", { id: item.id })));

  const added: Record<string, number> = {};
  for (const { entry } of resolved) added[entry.type] = (added[entry.type] ?? 0) + 1;
  return NextResponse.json({ added, not_found: { movies: [], shows: [] } });
}
