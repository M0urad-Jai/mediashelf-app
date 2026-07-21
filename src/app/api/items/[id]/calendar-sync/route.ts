import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { syncCalendarForItem, removeCalendarSyncForItem } from "@/lib/calendarSync";

export const dynamic = "force-dynamic";

async function findOwned(id: string, userId: string) {
  const item = await prisma.mediaItem.findUnique({ where: { id } });
  if (!item || item.userId !== userId) return null;
  return item;
}

// POST — enable "Track in Calendar" and sync immediately from whatever
// rich metadata is already cached (fetch it fresh first if there's none).
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const item = await findOwned(params.id, auth);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.mediaItem.update({ where: { id: item.id }, data: { calendarTrackingEnabled: true } });
  if (updated.richMetadata) await syncCalendarForItem(updated, updated.richMetadata);
  return NextResponse.json({ ok: true });
}

// DELETE — disable and remove the auto-generated events for this item.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const item = await findOwned(params.id, auth);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.mediaItem.update({ where: { id: item.id }, data: { calendarTrackingEnabled: false } });
  await removeCalendarSyncForItem(item.id);
  return NextResponse.json({ ok: true });
}
