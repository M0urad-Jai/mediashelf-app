import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { getCredits, getWatchProviders, getImdbUrl } from "@/lib/providers/tmdb";

export const dynamic = "force-dynamic";

// GET /api/items/[id]/media-info — cast + streaming availability.
// Only populated for movies/shows that were added via TMDB search; manual
// entries or other media types get empty results, and the UI falls back
// to the generic "Find it" link in that case.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const item = await prisma.mediaItem.findUnique({ where: { id: params.id } });
  if (!item || item.userId !== auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isMovieOrShow = item.type === "MOVIE" || item.type === "SHOW";
  const hasTmdbId = item.externalSource === "TMDB" && item.externalId;

  if (!isMovieOrShow || !hasTmdbId) {
    return NextResponse.json({ cast: [], watchProviders: { stream: [], rentBuy: [], link: null }, imdbUrl: null });
  }

  const kind = item.type === "MOVIE" ? "movie" : "tv";
  const [cast, watchProviders, imdbUrl] = await Promise.all([
    getCredits(kind, item.externalId!),
    getWatchProviders(kind, item.externalId!),
    getImdbUrl(kind, item.externalId!),
  ]);

  return NextResponse.json({ cast, watchProviders, imdbUrl });
}
