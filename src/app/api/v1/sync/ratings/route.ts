import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";
import { parseSyncBody, resolveMediaItems } from "@/lib/sync";
import { toTraktEnvelope } from "@/lib/trakt";
import { fireWebhook } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const items = await prisma.mediaItem.findMany({
    where: { userId: auth.userId, rating: { not: null } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(items.map((i) => ({ rated_at: i.updatedAt, rating: i.rating, ...toTraktEnvelope(i) })));
}

// POST /api/v1/sync/ratings { movies: [{ ids, rating }], ... } — rating is 0–5 (half-star steps).
export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  const entries = parseSyncBody(await req.json().catch(() => ({})));
  const resolved = await resolveMediaItems(auth.userId, entries);

  await Promise.all(
    resolved.map(({ item, entry }) =>
      prisma.mediaItem.update({ where: { id: item.id }, data: { rating: entry.rating ?? item.rating } })
    )
  );
  await Promise.all(resolved.map(({ item }) => fireWebhook(auth.userId, "rating.updated", { id: item.id })));

  const added: Record<string, number> = {};
  for (const { entry } of resolved) added[entry.type] = (added[entry.type] ?? 0) + 1;
  return NextResponse.json({ added, not_found: { movies: [], shows: [] } });
}
