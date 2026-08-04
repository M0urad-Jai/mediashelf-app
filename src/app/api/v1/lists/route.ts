import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const lists = await prisma.collection.findMany({
    where: { userId: auth.userId },
    include: { _count: { select: { items: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(lists.map((l) => ({ ids: { trakt: l.id }, name: l.name, item_count: l._count.items, updated_at: l.updatedAt })));
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });

  const list = await prisma.collection.create({ data: { userId: auth.userId, name } });
  return NextResponse.json({ ids: { trakt: list.id }, name: list.name }, { status: 201 });
}
