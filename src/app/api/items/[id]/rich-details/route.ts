import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { getRichDetails as getTmdbRichDetails, TmdbRichDetails } from "@/lib/providers/tmdb";
import { getRichDetails as getAniListRichDetails, getAnimeSupplement, AniListRichDetails } from "@/lib/providers/anilist";
import { getRichDetails as getOpenLibraryRichDetails } from "@/lib/providers/openLibrary";
import { getRichDetails as getMusicBrainzRichDetails } from "@/lib/providers/musicbrainz";
import { getRichDetails as getRawgRichDetails, RawgRichDetails } from "@/lib/providers/rawg";
import { syncCalendarForItem } from "@/lib/calendarSync";

export const dynamic = "force-dynamic";

const RICH_METADATA_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function fetchForItem(type: string, externalSource: string, externalId: string): Promise<unknown> {
  switch (externalSource) {
    case "TMDB": {
      // Anime is a TV show on TMDB — same endpoint/shape as SHOW, plus a
      // best-effort AniList supplement for the fields TMDB doesn't carry
      // (studios, tags, source material, format, AniList's airing status).
      const kind = type === "MOVIE" ? "movie" : "tv";
      const rich = await getTmdbRichDetails(kind, externalId);
      if (!rich) return null;
      if (type === "ANIME") {
        const year = rich.releaseDate ? Number(rich.releaseDate.slice(0, 4)) : null;
        const supplement = await getAnimeSupplement(rich.title, year).catch(() => null);
        return supplement ? { ...rich, animeSupplement: supplement } : rich;
      }
      return rich;
    }
    case "ANILIST":
      // Legacy path — only reachable for items added before this change,
      // whose externalSource is still ANILIST.
      return getAniListRichDetails(externalId);
    case "OPEN_LIBRARY":
      return getOpenLibraryRichDetails(externalId);
    case "MUSICBRAINZ":
      return getMusicBrainzRichDetails(externalId);
    case "RAWG":
      return getRawgRichDetails(externalId);
    default:
      return null;
  }
}

// Best-effort short tagline for card display, whatever the provider has.
function extractTagline(externalSource: string, data: unknown): string | null {
  if (externalSource === "TMDB") return (data as TmdbRichDetails).tagline || null;
  if (externalSource === "RAWG") return (data as RawgRichDetails).tagline || null;
  if (externalSource === "ANILIST") {
    const d = data as AniListRichDetails;
    return d.description ? d.description.split(/(?<=[.!?])\s/)[0].slice(0, 140) : null;
  }
  return null;
}

// GET /api/items/[id]/rich-details — comprehensive provider metadata,
// cached on the item and refreshed when stale or ?refresh=1. Also keeps
// `tagline` (card display) and calendar tracking (if enabled) in sync
// whenever fresh data comes in.
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  // FIX: Await params to unwrap the Promise before accessing its properties
  const { id } = await params;
  const item = await prisma.mediaItem.findUnique({ where: { id: id } });
  if (!item || item.userId !== auth) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!item.externalSource || !item.externalId) {
    return NextResponse.json({ data: null, source: null, fetchedAt: null });
  }

  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  const isStale =
    !item.richMetadataFetchedAt || Date.now() - item.richMetadataFetchedAt.getTime() > RICH_METADATA_TTL_MS;

  if (item.richMetadata && !forceRefresh && !isStale) {
    return NextResponse.json({ data: item.richMetadata, source: item.externalSource, fetchedAt: item.richMetadataFetchedAt });
  }

  const data = await fetchForItem(item.type, item.externalSource, item.externalId);

  if (data) {
    const updated = await prisma.mediaItem.update({
      where: { id: item.id },
      data: {
        richMetadata: data as never,
        richMetadataFetchedAt: new Date(),
        tagline: extractTagline(item.externalSource, data),
      },
    });
    if (updated.calendarTrackingEnabled) await syncCalendarForItem(updated, data);
    return NextResponse.json({ data: updated.richMetadata, source: item.externalSource, fetchedAt: updated.richMetadataFetchedAt });
  }

  return NextResponse.json({ data: item.richMetadata, source: item.externalSource, fetchedAt: item.richMetadataFetchedAt });
}
