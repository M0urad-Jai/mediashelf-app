import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { toPublicCalendarEvents } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/v1/calendar/:start/:days — e.g. /api/v1/calendar/2026-07-23/7
export async function GET(req: NextRequest, { params }: { params: { start: string; days: string } }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const start = new Date(params.start);
  const days = Math.max(1, Math.min(365, parseInt(params.days, 10) || 7));
  if (Number.isNaN(start.getTime())) return NextResponse.json({ error: "invalid start date" }, { status: 400 });
  const end = new Date(start.getTime() + days * 86400000);

  const events = await prisma.calendarEvent.findMany({
    where: { userId: auth.userId, date: { gte: start, lte: end } },
    orderBy: { date: "asc" },
    include: { mediaItem: { select: { id: true, title: true, type: true } } },
  });

  return NextResponse.json(
    toPublicCalendarEvents(events).map((e) => ({
      date: e.date,
      type: e.type,
      title: e.title,
      season: e.seasonNumber,
      episode: e.episodeNumber,
      media_item_id: e.mediaItemId,
    }))
  );
}
