import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; itemId: string } }
) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const collection = await prisma.collection.findUnique({ where: { id: params.id } });
  if (!collection || collection.userId !== auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.collectionItem.deleteMany({
    where: { collectionId: params.id, mediaItemId: params.itemId },
  });
  return NextResponse.json({ ok: true });
}
