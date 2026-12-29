import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, findMediaItems } from "@/lib/sync";
import { toTraktEnvelope, RESOURCE_TO_TYPE } from "@/lib/trakt";
import { parsePagination, paginated } from "@/lib/pagination";
import { fireWebhook } from "@/lib/webhooks";
import { Prisma } from "@prisma/client";
import { mergeEpisodeProgress } from "@/lib/episodeProgress";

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

  // Multiple entries can target the same show. Group them first so every
  // episode is merged into one progress map instead of repeatedly writing
  // a stale copy of the same JSON value.
  const byItem = new Map<string, { item: (typeof resolved)[number]["item"]; entries: (typeof resolved)[number]["entry"][] }>();
  for (const row of resolved) {
    const group = byItem.get(row.item.id) ?? { item: row.item, entries: [] };
    group.entries.push(row.entry);
    byItem.set(row.item.id, group);
  }

  await Promise.all([...byItem.values()].map(async ({ item, entries }) => {
    // Serializable transactions prevent concurrent sync requests from silently
    // overwriting each other's episodeProgress JSON. Retry serialization conflicts.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await prisma.$transaction(async (tx) => {
          const current = await tx.mediaItem.findFirst({ where: { id: item.id, userId: auth.userId } });
          if (!current) return;
          const episodeEntries = entries.filter((entry) =>
            typeof entry.seasonNumber === "number" && typeof entry.episodeNumber === "number");
          const movieEntries = entries.filter((entry) => !episodeEntries.includes(entry));
          const { progress: map, changed: progressChanged } = mergeEpisodeProgress(
            current.episodeProgress as Record<string, number[]> | null,
            episodeEntries
          );
          const historyRows = entries.map((entry) => ({
            userId: auth.userId,
            mediaItemId: item.id,
            action: "watch",
            seasonNumber: entry.seasonNumber ?? null,
            episodeNumber: entry.episodeNumber ?? null,
            watchedAt: entry.watchedAt ? new Date(entry.watchedAt) : new Date(),
          }));
          await tx.watchHistory.createMany({ data: historyRows });
          const updateData: Prisma.MediaItemUpdateInput = {};
          if (progressChanged) updateData.episodeProgress = map as Prisma.InputJsonValue;
          if (movieEntries.length) {
            const watchedAt = movieEntries.reduce((latest, entry) => {
              const date = entry.watchedAt ? new Date(entry.watchedAt) : new Date();
              return date > latest ? date : latest;
            }, new Date(0));
            if (current.status === "COMPLETED") {
              updateData.rewatchCount = { increment: movieEntries.length };
              updateData.finishedAt = watchedAt;
            } else {
              updateData.status = "COMPLETED";
              updateData.finishedAt = watchedAt;
              if (movieEntries.length > 1) updateData.rewatchCount = { increment: movieEntries.length - 1 };
            }
          }
          if (Object.keys(updateData).length) await tx.mediaItem.update({ where: { id: item.id }, data: updateData });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        const code = (error as { code?: string }).code;
        if (code !== "P2034" || attempt === 2) throw error;
      }
    }
  }));
  await Promise.all([...byItem.keys()].map((id) => fireWebhook(auth.userId, "item.watched", { id })));

  const added: Record<string, number> = {};
  for (const { entry } of resolved) added[entry.type] = (added[entry.type] ?? 0) + 1;
  const notFoundTypes = Object.fromEntries(Object.keys(RESOURCE_TO_TYPE).map((k) => [k, []]));
  return NextResponse.json({ added, not_found: notFoundTypes });
}
