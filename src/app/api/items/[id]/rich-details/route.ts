import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { getRichDetails as getTmdbRichDetails } from "@/lib/providers/tmdb";
import { getRichDetails as getAniListRichDetails } from "@/lib/providers/anilist";
import { getRichDetails as getOpenLibraryRichDetails } from "@/lib/providers/openLibrary";
import { getRichDetails as getMusicBrainzRichDetails } from "@/lib/providers/musicbrainz";

export const dynamic = "force-dynamic";

// Rich payloads reference things that legitimately change (vote counts,
// "in production" status, next airing episode) but not so often that
// every page view needs a fresh fetch — a week keeps the source APIs
// from being hit on every visit while still catching most updates.
const RICH_METADATA_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function fetchForItem(type: string, externalSource: string, externalId: string): Promise<unknown> {
  switch (externalSource) {
    case "TMDB":
      return getTmdbRichDetails(type === "MOVIE" ? "movie" : "tv", externalId);
    case "ANILIST":
      return getAniListRichDetails(externalId);
    case "OPEN_LIBRARY":
      return getOpenLibraryRichDetails(externalId);
    case "MUSICBRAINZ":
      return getMusicBrainzRichDetails(externalId);
    default:
      return null;
  }
}

// GET /api/items/[id]/rich-details — comprehensive provider metadata
// (cast, crew, images, seasons, editions, staff, release history, etc.),
// cached on the item and refreshed when stale or when ?refresh=1 is
// passed (wired to the detail page's "Refresh" button). Only meaningful
// for items linked to a supported external source; manual entries get
// { data: null }.
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const item = await prisma.mediaItem.findUnique({ where: { id: params.id } });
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
      data: { richMetadata: data as never, richMetadataFetchedAt: new Date() },
    });
    return NextResponse.json({ data: updated.richMetadata, source: item.externalSource, fetchedAt: updated.richMetadataFetchedAt });
  }

  // Fetch failed (rate limit, source down, etc.) — fall back to whatever
  // was cached before, rather than blanking out a previously-working page.
  return NextResponse.json({ data: item.richMetadata, source: item.externalSource, fetchedAt: item.richMetadataFetchedAt });
}
