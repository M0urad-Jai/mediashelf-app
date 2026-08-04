import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, findMediaItems } from "@/lib/sync";

export const dynamic = "force-dynamic";

// POST /api/v1/sync/history/remove { ids?: string[] /* history entry ids */, movies?: [...], shows?: [...] }
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => ({}));
  const historyIds: string[] = Array.isArray(body.ids) ? body.ids : [];

  const entries = parseSyncBody(body);
  const found = await findMediaItems(auth.userId, entries);

  const result = await prisma.watchHistory.deleteMany({
    where: {
      userId: auth.userId,
      OR: [
        ...(historyIds.length ? [{ id: { in: historyIds } }] : []),
        ...(found.length ? [{ mediaItemId: { in: found.map((f) => f.item.id) } }] : []),
      ],
    },
  });

  return NextResponse.json({ deleted: { history: result.count }, not_found: { ids: [] } });
}
