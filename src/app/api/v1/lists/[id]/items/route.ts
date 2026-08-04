import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, resolveMediaItems } from "@/lib/sync";
import { toTraktEnvelope } from "@/lib/trakt";

export const dynamic = "force-dynamic";

async function ownedList(userId: string, id: string) {
  return prisma.collection.findFirst({ where: { id, userId } });
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const list = await ownedList(auth.userId, params.id);
  if (!list) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const items = await prisma.collectionItem.findMany({ where: { collectionId: list.id }, include: { mediaItem: true } });
  return NextResponse.json(items.map((i) => ({ listed_at: i.addedAt, ...toTraktEnvelope(i.mediaItem) })));
}

// POST { movies: [...], shows: [...], ... } — adds items to the list, creating them if needed.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const list = await ownedList(auth.userId, params.id);
  if (!list) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const entries = parseSyncBody(await req.json().catch(() => ({})));
  const resolved = await resolveMediaItems(auth.userId, entries);

  await Promise.all(
    resolved.map(({ item }) =>
      prisma.collectionItem.upsert({
        where: { collectionId_mediaItemId: { collectionId: list.id, mediaItemId: item.id } },
        create: { collectionId: list.id, mediaItemId: item.id },
        update: {},
      })
    )
  );

  const added: Record<string, number> = {};
  for (const { entry } of resolved) added[entry.type] = (added[entry.type] ?? 0) + 1;
  return NextResponse.json({ added, not_found: { movies: [], shows: [] } });
}
