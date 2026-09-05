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

  // Prisma rejects an empty OR/AND/NOT array (a `deleteMany` that fell through
  // to "match all" because both branches were empty would be catastrophic).
  // Build the OR only if at least one branch has rows; if neither does, there
  // is nothing to delete — return zero rather than issuing a userId-only
  // deleteMany that wipes the user's entire history.
  const orClauses = [
    ...(historyIds.length ? [{ id: { in: historyIds } }] : []),
    ...(found.length ? [{ mediaItemId: { in: found.map((f) => f.item.id) } }] : []),
  ];
  if (orClauses.length === 0) {
    return NextResponse.json({ deleted: { history: 0 }, not_found: { ids: [] } });
  }

  const result = await prisma.watchHistory.deleteMany({
    where: { userId: auth.userId, OR: orClauses },
  });

  return NextResponse.json({ deleted: { history: result.count }, not_found: { ids: [] } });
}
