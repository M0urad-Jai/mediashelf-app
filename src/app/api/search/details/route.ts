import { NextRequest, NextResponse } from "next/server";
import { requireUserId } from "@/lib/requireUser";
import { getDetails } from "@/lib/providers/tmdb";

export const dynamic = "force-dynamic";

// GET /api/search/details?type=MOVIE|SHOW|ANIME&id=<tmdbId>
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const id = searchParams.get("id");
  if (!id || (type !== "MOVIE" && type !== "SHOW" && type !== "ANIME")) {
    return NextResponse.json({ runtimeMinutes: null, genres: [] });
  }

  // Anime is a TV show on TMDB — same "tv" endpoint as SHOW.
  const details = await getDetails(type === "MOVIE" ? "movie" : "tv", id);
  return NextResponse.json(details);
}
