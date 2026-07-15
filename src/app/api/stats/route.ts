import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { MEDIA_TYPES } from "@/lib/mediaConfig";

export const dynamic = "force-dynamic";

// GET /api/stats — per-type counts + total + recently updated items.
export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const counts = await prisma.mediaItem.groupBy({
    by: ["type"],
    where: { userId },
    _count: { _all: true },
  });

  const byType = Object.fromEntries(MEDIA_TYPES.map((t) => [t, 0]));
  for (const row of counts) byType[row.type] = row._count._all;

  const total = Object.values(byType).reduce((a, b) => a + b, 0);

  const recent = await prisma.mediaItem.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 8,
  });

  return NextResponse.json({ byType, total, recent });
}
