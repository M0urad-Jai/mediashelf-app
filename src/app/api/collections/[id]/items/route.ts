import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const collection = await prisma.collection.findUnique({ where: { id: params.id } });
  if (!collection || collection.userId !== auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const mediaItemId = String(body.mediaItemId || "");
  const item = await prisma.mediaItem.findUnique({ where: { id: mediaItemId } });
  if (!item || item.userId !== auth) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  try {
    await prisma.collectionItem.create({
      data: { collectionId: params.id, mediaItemId },
    });
  } catch {
    // unique constraint — already in this collection, treat as success
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
