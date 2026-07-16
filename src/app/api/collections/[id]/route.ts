import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { toPublicItem } from "@/lib/serialize";

export const dynamic = "force-dynamic";

async function findOwned(id: string, userId: string) {
  const c = await prisma.collection.findUnique({ where: { id } });
  if (!c || c.userId !== userId) return null;
  return c;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const collection = await prisma.collection.findUnique({
    where: { id: params.id },
    include: { items: { include: { mediaItem: true }, orderBy: { addedAt: "desc" } } },
  });
  if (!collection || collection.userId !== auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const decrypted = {
    ...collection,
    items: collection.items.map((i) => ({ ...i, mediaItem: toPublicItem(i.mediaItem) })),
  };
  return NextResponse.json({ collection: decrypted });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const existing = await findOwned(params.id, auth);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const collection = await prisma.collection.update({
    where: { id: params.id },
    data: { name: String(body.name).trim() },
  });
  return NextResponse.json({ collection });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const existing = await findOwned(params.id, auth);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.collection.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
