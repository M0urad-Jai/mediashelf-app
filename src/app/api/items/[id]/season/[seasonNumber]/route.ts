import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { getSeasonDetails } from "@/lib/providers/tmdb";

export const dynamic = "force-dynamic";

// GET /api/items/[id]/season/[seasonNumber] — full episode list for one
// season of a TV show. Kept out of the main rich-details payload and
// fetched only when a season is expanded, since a long-running show can
// have dozens of seasons' worth of episodes nobody will ever look at.
export async function GET(
  _req: Request,
  { params }: { params: { id: string; seasonNumber: string } }
) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const item = await prisma.mediaItem.findUnique({ where: { id: params.id } });
  if (!item || item.userId !== auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  // Anime is tracked exactly like a show now — same TMDB season/episode
  // endpoint applies to either type.
  if ((item.type !== "SHOW" && item.type !== "ANIME") || item.externalSource !== "TMDB" || !item.externalId) {
    return NextResponse.json({ episodes: [] });
  }

  const seasonNumber = Number(params.seasonNumber);
  if (!Number.isFinite(seasonNumber)) {
    return NextResponse.json({ error: "Invalid season number" }, { status: 400 });
  }

  const episodes = await getSeasonDetails(item.externalId, seasonNumber);
  return NextResponse.json({ episodes });
}
