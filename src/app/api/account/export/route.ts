import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { toPublicItems, toPublicUser } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/account/export?format=json|csv
// Exports everything MediaShelf knows about the signed-in user: profile,
// every media item (decrypted, same as the rest of the app returns them),
// and collections with the item ids they contain. CSV covers just the
// media items, since that's the part people actually want in a
// spreadsheet; JSON covers everything.
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const format = new URL(req.url).searchParams.get("format") === "csv" ? "csv" : "json";

  const [user, items, collections] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, avatarUrl: true, createdAt: true },
    }),
    prisma.mediaItem.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.collection.findMany({
      where: { userId },
      include: { items: { select: { mediaItemId: true, addedAt: true } } },
    }),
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
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mediashelf-export-${userId}.json"`,
    },
  });
}
