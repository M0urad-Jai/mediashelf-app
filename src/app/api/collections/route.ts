import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { toPublicItem } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const collections = await prisma.collection.findMany({
    where: { userId: auth },
    orderBy: { updatedAt: "desc" },
    include: { items: { include: { mediaItem: true } } },
  });
  const decrypted = collections.map((c) => ({
    ...c,
    items: c.items.map((i) => ({ ...i, mediaItem: toPublicItem(i.mediaItem) })),
  }));
  return NextResponse.json({ collections: decrypted });
}

export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const name = String(body.name || "").trim();
  if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const collection = await prisma.collection.create({
    data: { userId: auth, name },
    include: { items: { include: { mediaItem: true } } },
  });
  return NextResponse.json({ collection }, { status: 201 });
}
