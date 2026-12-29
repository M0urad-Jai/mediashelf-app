import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { encryptNullable } from "@/lib/crypto";
import { toPublicItem } from "@/lib/serialize";

export const dynamic = "force-dynamic";

async function findOwnedItem(id: string, userId: string) {
  const item = await prisma.mediaItem.findUnique({ where: { id } });
  if (!item || item.userId !== userId) return null;
  return item;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  // FIX: Await params to unwrap the Promise before accessing its properties
  const { id } = await params;
  const item = await findOwnedItem(id, auth);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item: toPublicItem(item) });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const existing = await findOwnedItem(params.id, auth);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const data: Record<string, unknown> = {};

  const passthrough = [
    "title",
    "creator",
    "genre",
    "genres",
    "coverUrl",
    "overview",
    "status",
    "externalSource",
    "externalId",
    "externalUrl",
  ];
  for (const key of passthrough) {
    if (key in body) data[key] = body[key] || null;
  }
  if ("notes" in body) data.notes = encryptNullable(body.notes);
  if ("queuePriority" in body) data.queuePriority = body.queuePriority;
  if ("type" in body) data.type = body.type;
  if ("year" in body) data.year = body.year != null ? Number(body.year) : null;
  if ("runtimeMinutes" in body) data.runtimeMinutes = body.runtimeMinutes != null ? Number(body.runtimeMinutes) : null;
  if ("rating" in body) data.rating = body.rating != null ? Number(body.rating) : null;
  if ("progress" in body) data.progress = body.progress != null ? Number(body.progress) : null;
  if ("totalUnits" in body) data.totalUnits = body.totalUnits != null ? Number(body.totalUnits) : null;
  if ("startedAt" in body) data.startedAt = body.startedAt ? new Date(body.startedAt) : null;
  if ("finishedAt" in body) data.finishedAt = body.finishedAt ? new Date(body.finishedAt) : null;
  if ("rewatchCount" in body) data.rewatchCount = body.rewatchCount != null ? Number(body.rewatchCount) : 0;
  if ("episodeProgress" in body) data.episodeProgress = body.episodeProgress ?? null;
  if ("status" in body && body.status !== "COMPLETED" && existing.isFavorite && !("isFavorite" in body)) {
    // Un-completing a favorited item (e.g. reverting to In progress) also
    // clears its favorite flag, so it doesn't linger in the Favorites list
    // for an item that's no longer marked as finished. Re-completing it
    // later starts favorite-eligible-but-off, same as any other item.
    data.isFavorite = false;
  }
  if ("isFavorite" in body) {
    // Favoriting is only meaningful once the item is actually completed —
    // enforced here too (not just hidden in the UI) so it can't be set via
    // a direct API call while the item is still planned/in-progress/DNF.
    // Use whichever status the item will have *after* this same PATCH, so
    // a combined "mark watched + favorite" request in one call works.
    const nextStatus = "status" in body ? body.status : existing.status;
    data.isFavorite = Boolean(body.isFavorite) && nextStatus === "COMPLETED";
  }

  const item = await prisma.mediaItem.update({ where: { id: params.id }, data });
  return NextResponse.json({ item: toPublicItem(item) });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const existing = await findOwnedItem(params.id, auth);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.mediaItem.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
