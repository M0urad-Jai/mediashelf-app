import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { encryptNullable } from "@/lib/crypto";
import { toPublicCalendarEvent } from "@/lib/serialize";
import { CalendarEventType } from "@prisma/client";

export const dynamic = "force-dynamic";

async function findOwned(id: string, userId: string) {
  const event = await prisma.calendarEvent.findUnique({ where: { id } });
  if (!event || event.userId !== userId) return null;
  return event;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const existing = await findOwned(params.id, auth);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const data: Record<string, unknown> = {};

  if ("title" in body) {
    const title = String(body.title || "").trim();
    if (!title) return NextResponse.json({ error: "Title can't be empty" }, { status: 400 });
    data.title = title;
  }
  if ("date" in body) {
    const date = new Date(body.date);
    if (Number.isNaN(date.getTime())) return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    data.date = date;
    // A new date means "due" is a fresh question — let it notify again.
    data.notifiedAt = null;
  }
  if ("type" in body && Object.values(CalendarEventType).includes(body.type)) data.type = body.type;
  if ("mediaItemId" in body) {
    if (body.mediaItemId) {
      const owned = await prisma.mediaItem.findUnique({ where: { id: body.mediaItemId } });
      if (!owned || owned.userId !== auth) {
        return NextResponse.json({ error: "That library item wasn't found" }, { status: 400 });
      }
    }
    data.mediaItemId = body.mediaItemId || null;
  }
  if ("seasonNumber" in body) data.seasonNumber = body.seasonNumber != null ? Number(body.seasonNumber) : null;
  if ("episodeNumber" in body) data.episodeNumber = body.episodeNumber != null ? Number(body.episodeNumber) : null;
  if ("notes" in body) data.notes = encryptNullable(body.notes);

  const event = await prisma.calendarEvent.update({
    where: { id: params.id },
    data,
    include: {
      mediaItem: { select: { id: true, title: true, type: true, coverUrl: true } },
    },
  });
  return NextResponse.json({ event: toPublicCalendarEvent(event) });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const existing = await findOwned(params.id, auth);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.calendarEvent.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
