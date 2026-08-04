import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, findMediaItems } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const entries = parseSyncBody(await req.json().catch(() => ({})));
  const found = await findMediaItems(auth.userId, entries);
  await prisma.mediaItem.updateMany({
    where: { id: { in: found.map((f) => f.item.id) } },
    data: { isFavorite: false },
  });

  const deleted: Record<string, number> = {};
  for (const { entry } of found) deleted[entry.type] = (deleted[entry.type] ?? 0) + 1;
  return NextResponse.json({ deleted, not_found: { movies: [], shows: [] } });
}
