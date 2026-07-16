import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { MEDIA_TYPES } from "@/lib/mediaConfig";
import { toPublicItems } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/stats — dashboard + statistics page aggregates.
export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const [byTypeCounts, byStatusCounts, allForRating, recent, continueItems] =
    await Promise.all([
      prisma.mediaItem.groupBy({ by: ["type"], where: { userId }, _count: { _all: true } }),
      prisma.mediaItem.groupBy({ by: ["status"], where: { userId }, _count: { _all: true } }),
      prisma.mediaItem.findMany({ where: { userId, rating: { not: null } }, select: { rating: true } }),
      prisma.mediaItem.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 8 }),
      prisma.mediaItem.findMany({
        where: { userId, status: "IN_PROGRESS" },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
    ]);

  const byType = Object.fromEntries(MEDIA_TYPES.map((t) => [t, 0]));
  for (const row of byTypeCounts) byType[row.type] = row._count._all;
  const total = Object.values(byType).reduce((a, b) => a + b, 0);

  const byStatus = {
    PLANNED: 0,
    IN_PROGRESS: 0,
    COMPLETED: 0,
    DNF: 0,
    ...Object.fromEntries(byStatusCounts.map((r) => [r.status, r._count._all])),
  };

  const ratings = allForRating.map((r) => r.rating!).filter((r) => r != null);
  const averageRating = ratings.length
    ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
    : null;

  const ratingDistribution: Record<string, number> = {};
  for (let i = 0.5; i <= 5; i += 0.5) ratingDistribution[i.toString()] = 0;
  for (const r of ratings) {
    const key = r.toString();
    ratingDistribution[key] = (ratingDistribution[key] ?? 0) + 1;
  }

  // in-progress counts per type, for the dashboard greeting line
  const inProgressPerType = Object.fromEntries(MEDIA_TYPES.map((t) => [t, 0]));
  const inProgressAll = await prisma.mediaItem.findMany({
    where: { userId, status: "IN_PROGRESS" },
    select: { type: true },
  });
  for (const row of inProgressAll) {
    inProgressPerType[row.type] = (inProgressPerType[row.type] ?? 0) + 1;
  }

  // genre tally for "most consumed genres"
  const genreRows = await prisma.mediaItem.findMany({
    where: { userId, genre: { not: null } },
    select: { genre: true },
  });
  const genreCounts: Record<string, number> = {};
  for (const row of genreRows) {
    if (!row.genre) continue;
    genreCounts[row.genre] = (genreCounts[row.genre] ?? 0) + 1;
  }
  const topGenres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([genre, count]) => ({ genre, count }));

  // completions by year for "yearly progress"
  const finishedRows = await prisma.mediaItem.findMany({
    where: { userId, finishedAt: { not: null } },
    select: { finishedAt: true },
  });
  const byYear: Record<string, number> = {};
  for (const row of finishedRows) {
    const y = row.finishedAt!.getFullYear().toString();
    byYear[y] = (byYear[y] ?? 0) + 1;
  }
  const yearlyProgress = Object.entries(byYear)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, count]) => ({ year, count }));

  return NextResponse.json({
    byType,
    byStatus,
    total,
    recent: toPublicItems(recent),
    continueItems: toPublicItems(continueItems),
    inProgressPerType,
    averageRating,
    ratingDistribution,
    topGenres,
    yearlyProgress,
  });
}
