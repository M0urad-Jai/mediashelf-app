import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { toPublicItems, toPublicUser, toPublicCalendarEvents } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/account/export?format=json|csv
// JSON exports the profile, media items, collections, watch history and
// calendar events. CSV intentionally contains the media-item rows only.
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const format = new URL(req.url).searchParams.get("format") === "csv" ? "csv" : "json";

  const [user, items, collections, watchHistory, calendarEvents] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, avatarUrl: true, createdAt: true },
    }),
    prisma.mediaItem.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.collection.findMany({
      where: { userId },
      include: { items: { select: { mediaItemId: true, addedAt: true } } },
    }),
    prisma.watchHistory.findMany({ where: { userId }, orderBy: { watchedAt: "asc" } }),
    prisma.calendarEvent.findMany({ where: { userId }, orderBy: { date: "asc" } }),
  ]);

  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const publicItems = toPublicItems(items);

  if (format === "csv") {
    const columns = [
      "id", "type", "title", "creator", "year", "genre", "status",
      "queuePriority", "rating", "progress", "totalUnits", "startedAt",
      "finishedAt", "notes", "externalSource", "externalUrl", "createdAt", "updatedAt",
    ] as const;

    const escape = (v: unknown) => {
      if (v == null) return "";
      const s = String(v instanceof Date ? v.toISOString() : v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = publicItems.map((item) => columns.map((c) => escape((item as Record<string, unknown>)[c])).join(","));
    const csv = [columns.join(","), ...rows].join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mediashelf-export-${userId}.csv"`,
      },
    });
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    user: toPublicUser(user),
    items: publicItems,
    collections: collections.map((c) => ({
      id: c.id,
      name: c.name,
      createdAt: c.createdAt,
      items: c.items,
    })),
    watchHistory,
    calendarEvents: toPublicCalendarEvents(calendarEvents),
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mediashelf-export-${userId}.json"`,
    },
  });
}
