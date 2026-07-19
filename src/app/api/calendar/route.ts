import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { encryptNullable } from "@/lib/crypto";
import { toPublicCalendarEvent, toPublicCalendarEvents } from "@/lib/serialize";
import { CalendarEventType, Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

// GET /api/calendar?start=2026-07-01&end=2026-07-31 — events in a date
// range (inclusive), used to fill in a month grid. Omit both to get every
// upcoming event (today onward), used for the "Upcoming" list.
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");

  const where: Prisma.CalendarEventWhereInput = { userId: auth };
  if (start || end) {
    where.date = {
      ...(start ? { gte: new Date(start) } : {}),
      ...(end ? { lte: new Date(end) } : {}),
    };
  } else {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    where.date = { gte: startOfToday };
  }

  const events = await prisma.calendarEvent.findMany({
    where,
    orderBy: { date: "asc" },
    include: {
      mediaItem: { select: { id: true, title: true, type: true, coverUrl: true } },
    },
  });
  return NextResponse.json({ events: toPublicCalendarEvents(events) });
}

// POST /api/calendar — create a calendar entry (upcoming release, an
// episode airing, or a planned re-watch). mediaItemId is optional — an
// event can point at nothing yet (e.g. a movie that isn't in the library).
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const body = await req.json();
  const title = String(body.title || "").trim();
  const date = body.date ? new Date(body.date) : null;

  if (!title || !date || Number.isNaN(date.getTime())) {
    return NextResponse.json({ error: "title and a valid date are required" }, { status: 400 });
  }

  const type: CalendarEventType = Object.values(CalendarEventType).includes(body.type)
    ? body.type
    : CalendarEventType.RELEASE;

  if (body.mediaItemId) {
    const owned = await prisma.mediaItem.findUnique({ where: { id: body.mediaItemId } });
    if (!owned || owned.userId !== userId) {
      return NextResponse.json({ error: "That library item wasn't found" }, { status: 400 });
    }
  }

  const event = await prisma.calendarEvent.create({
    data: {
      userId,
      title,
      type,
      date,
      mediaItemId: body.mediaItemId || null,
      seasonNumber: body.seasonNumber != null ? Number(body.seasonNumber) : null,
      episodeNumber: body.episodeNumber != null ? Number(body.episodeNumber) : null,
      notes: encryptNullable(body.notes),
    },
    include: {
      mediaItem: { select: { id: true, title: true, type: true, coverUrl: true } },
    },
  });
  return NextResponse.json({ event: toPublicCalendarEvent(event) }, { status: 201 });
}
