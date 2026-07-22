import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { MediaType, ItemStatus, Prisma } from "@prisma/client";
import { encryptNullable } from "@/lib/crypto";
import { toPublicItem, toPublicItems } from "@/lib/serialize";

export const dynamic = "force-dynamic";

// GET /api/items?type=BOOK&status=IN_PROGRESS&search=ishiguro&sort=-updatedAt&favorite=1
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const { searchParams } = new URL(req.url);

  const type = searchParams.get("type") as MediaType | null;
  const status = searchParams.get("status") as ItemStatus | null;
  const search = searchParams.get("search")?.trim();
  const sort = searchParams.get("sort") ?? "-updatedAt";
  // "1"/"true" → only favorites. Any other value (or absent) → no filter,
  // so this stays additive to the existing type/status/search filters
  // rather than requiring a separate endpoint for the Favorites page.
  const favoriteOnly = ["1", "true"].includes((searchParams.get("favorite") ?? "").toLowerCase());

  const where: Prisma.MediaItemWhereInput = { userId };
  if (type) where.type = type;
  if (status) where.status = status;
  if (favoriteOnly) where.isFavorite = true;
  if (search) {
    // Note: this only matches title/creator/genre — notes are encrypted
    // at rest and can't be searched with a plain SQL `contains`.
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { creator: { contains: search, mode: "insensitive" } },
      { genre: { contains: search, mode: "insensitive" } },
    ];
  }

  const field = sort.replace(/^-/, "");
  const direction: Prisma.SortOrder = sort.startsWith("-") ? "desc" : "asc";
  const allowedSortFields = new Set([
    "updatedAt",
    "createdAt",
    "title",
    "rating",
    "year",
    "finishedAt",
  ]);
  const orderBy: Prisma.MediaItemOrderByWithRelationInput = allowedSortFields.has(field)
    ? { [field]: direction }
    : { updatedAt: "desc" };

  const items = await prisma.mediaItem.findMany({ where, orderBy });
  return NextResponse.json({ items: toPublicItems(items) });
}

// POST /api/items — create a new item
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const body = await req.json();

  if (!body.type || !body.title) {
    return NextResponse.json(
      { error: "type and title are required" },
      { status: 400 }
    );
  }

  try {
    const item = await prisma.mediaItem.create({
      data: {
        userId,
        type: body.type,
        title: body.title,
        creator: body.creator || null,
        year: body.year ? Number(body.year) : null,
        genre: body.genre || null,
        genres: body.genres || null,
        runtimeMinutes: body.runtimeMinutes != null ? Number(body.runtimeMinutes) : null,
        coverUrl: body.coverUrl || null,
        overview: body.overview || null,
        externalSource: body.externalSource || null,
        externalId: body.externalId || null,
        externalUrl: body.externalUrl || null,
        status: body.status || "PLANNED",
        queuePriority: body.queuePriority || "NORMAL",
        rating: body.rating != null ? Number(body.rating) : null,
        notes: encryptNullable(body.notes),
        progress: body.progress != null ? Number(body.progress) : null,
        totalUnits: body.totalUnits != null ? Number(body.totalUnits) : null,
        startedAt: body.startedAt ? new Date(body.startedAt) : null,
        finishedAt: body.finishedAt ? new Date(body.finishedAt) : null,
      },
    });
    return NextResponse.json({ item: toPublicItem(item) }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Could not create item" },
      { status: 500 }
    );
  }
}
