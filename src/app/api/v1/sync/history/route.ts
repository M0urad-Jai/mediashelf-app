import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, findMediaItems } from "@/lib/sync";
import { toTraktEnvelope, RESOURCE_TO_TYPE } from "@/lib/trakt";
import { parsePagination, paginated } from "@/lib/pagination";
import { fireWebhook } from "@/lib/webhooks";
import { Prisma } from "@prisma/client";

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
// Records a watch event. For episode-level watches (season+episode) we do NOT
// mark the parent item COMPLETED — the detail page derives overall status from
// episodeProgress + totalEpisodes, and the dashboard's "Continue" bar is the
// only "X of Y watched" view. For movie-style watches (no season/episode), the
// first event flips status to COMPLETED; subsequent events on an already-
// COMPLETED item count as rewatches. Items that don't exist yet are NOT
// auto-created here — that's the collection endpoint's job. (The Jellyfin
// plugin imports the collection before pushing history; this route shouldn't
// silently spawn ghost PLANNED items.)
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const entries = parseSyncBody(await req.json().catch(() => ({})));
  const resolved = await findMediaItems(auth.userId, entries);

  await Promise.all(
    resolved.map(({ item, entry }) => {
      const isEpisodeWatch =
        typeof entry.seasonNumber === "number" && typeof entry.episodeNumber === "number";
      const watchedAt = entry.watchedAt ? new Date(entry.watchedAt) : new Date();

      // For episode-level watches: append to episodeProgress; do NOT touch
      // status/finishedAt (the detail page derives those from this map). For
      // movie-style watches: first watch flips to COMPLETED; subsequent
      // watches on an already-COMPLETED item count as rewatches.
      const updateData: Prisma.MediaItemUpdateInput = isEpisodeWatch
        ? {}
        : item.status === "COMPLETED"
        ? { rewatchCount: { increment: 1 }, finishedAt: watchedAt }
        : { status: "COMPLETED", finishedAt: watchedAt };

      if (isEpisodeWatch) {
        const map = (item.episodeProgress as Record<string, number[]> | null) ?? {};
        const season = String(entry.seasonNumber);
        const list = map[season] ?? [];
        if (!list.includes(entry.episodeNumber!)) {
          map[season] = [...list, entry.episodeNumber!].sort((a, b) => a - b);
          updateData.episodeProgress = map as Prisma.InputJsonValue;
        }
      }

      return prisma.$transaction([
        prisma.watchHistory.create({
          data: {
            userId: auth.userId,
            mediaItemId: item.id,
            action: "watch",
            seasonNumber: entry.seasonNumber,
            episodeNumber: entry.episodeNumber,
            watchedAt,
          },
        }),
        prisma.mediaItem.update({ where: { id: item.id }, data: updateData }),
      ]);
    })
  );
  await Promise.all(resolved.map(({ item }) => fireWebhook(auth.userId, "item.watched", { id: item.id })));

  const added: Record<string, number> = {};
  for (const { entry } of resolved) added[entry.type] = (added[entry.type] ?? 0) + 1;
  const notFoundTypes = Object.fromEntries(Object.keys(RESOURCE_TO_TYPE).map((k) => [k, []]));
  return NextResponse.json({ added, not_found: notFoundTypes });
}
