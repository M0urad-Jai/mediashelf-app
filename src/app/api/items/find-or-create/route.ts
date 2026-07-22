import { NextRequest, NextResponse } from "next/server";
import { MediaType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/requireUser";
import { toPublicItem } from "@/lib/serialize";
import { upgradeCoverUrl } from "@/lib/upgradeCoverUrl";
import { getRichDetails as getTmdbRichDetails } from "@/lib/providers/tmdb";
import { getRichDetails as getAniListRichDetails, getAnimeSupplement } from "@/lib/providers/anilist";
import type { ExternalResult } from "@/lib/providers/types";

export const dynamic = "force-dynamic";

// GET /api/items/find-or-create?externalSource=TMDB&externalId=123 —
// lookup only, never creates anything. Used to check whether a clicked
// recommendation/similar/related title is already in the library so the
// UI can skip straight to it instead of asking to add something that's
// already there.
export async function GET(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;

  const externalSource = req.nextUrl.searchParams.get("externalSource");
  const externalId = req.nextUrl.searchParams.get("externalId");
  if (!externalSource || !externalId) {
    return NextResponse.json({ error: "externalSource and externalId are required" }, { status: 400 });
  }

  const existing = await prisma.mediaItem.findFirst({
    where: { userId: auth, externalSource, externalId },
  });
  return NextResponse.json({ item: existing ? toPublicItem(existing) : null });
}

// POST /api/items/find-or-create — only ever called after the user has
// explicitly confirmed the "add this to your library?" dialog (see
// RelatedAddDialog on the detail page) — clicking a recommended/similar/
// related title never lands here on its own. Hands back the existing
// item if it's already in the library (shouldn't normally happen, since
// the client checks via GET first, but kept as a safe fallback against a
// double-submit), or quick-adds a new one and returns that.
//
// Unlike a plain search-result quick-add, this always fetches the title's
// full rich details before creating it — the poster/cover a
// recommendation card displays is a small thumbnail (TMDB w185, AniList's
// "medium" tier), and reusing that verbatim would leave the library with
// a visibly blurrier image than the same title added via search. Fetching
// rich details up front gets the same high-res cover search-added items
// get, *and* caches the full metadata immediately so the new item's
// detail page doesn't need a separate first-load fetch.
export async function POST(req: NextRequest) {
  const auth = await requireUserId();
  if (auth instanceof NextResponse) return auth;
  const userId = auth;

  const body: Partial<ExternalResult> & { type?: MediaType } = await req.json().catch(() => ({}));
  const { type, title, externalSource, externalId } = body;

  if (!type || !title || !externalSource || !externalId) {
    return NextResponse.json({ error: "type, title, externalSource, and externalId are required" }, { status: 400 });
  }

  const existing = await prisma.mediaItem.findFirst({
    where: { userId, externalSource, externalId },
  });
  if (existing) {
    return NextResponse.json({ item: toPublicItem(existing), created: false });
  }

  let genre = body.genre || null;
  let genres: string | null = null;
  let runtimeMinutes: number | null = null;
  let coverUrl = upgradeCoverUrl(externalSource, body.coverUrl ?? null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let richMetadata: any = null;

  if ((type === "MOVIE" || type === "SHOW" || type === "ANIME") && externalSource === "TMDB") {
    try {
      // Anime is a TV show on TMDB — same rich-details endpoint as SHOW.
      const rich = await getTmdbRichDetails(type === "MOVIE" ? "movie" : "tv", externalId);
      if (rich) {
        if (rich.genres.length) {
          genres = rich.genres.map((g) => g.name).join(", ");
          genre = genre || rich.genres[0].name;
        }
        if (rich.runtimeMinutes != null) runtimeMinutes = rich.runtimeMinutes;
        if (rich.posterUrl) coverUrl = rich.posterUrl;
        richMetadata = rich;

        if (type === "ANIME") {
          // Best-effort secondary enrichment from AniList — studios, tags,
          // source material, format, AniList's own airing status. Never
          // blocks the add if it fails or finds no match.
          const supplement = await getAnimeSupplement(
            rich.title,
            rich.releaseDate ? Number(rich.releaseDate.slice(0, 4)) : null
          ).catch(() => null);
          if (supplement) richMetadata = { ...rich, animeSupplement: supplement };
        }
      }
    } catch {
      // Enrichment is a nice-to-have — fall through and add with what the
      // related-title payload already gave us rather than blocking the add.
    }
  } else if (type === "MANGA" && externalSource === "ANILIST") {
    try {
      const rich = await getAniListRichDetails(externalId);
      if (rich) {
        if (rich.genres.length) {
          genres = rich.genres.join(", ");
          genre = genre || rich.genres[0];
        }
        if (rich.coverUrl) coverUrl = rich.coverUrl;
        richMetadata = rich;
      }
    } catch {
      // Same as above — best effort.
    }
  }

  const item = await prisma.mediaItem.create({
    data: {
      userId,
      type,
      title,
      creator: body.creator || null,
      year: body.year ?? null,
      genre,
      genres,
      runtimeMinutes,
      coverUrl,
      overview: body.overview || null,
      externalSource,
      externalId,
      externalUrl: body.externalUrl || null,
      status: "PLANNED",
      queuePriority: "NORMAL",
      richMetadata: richMetadata ?? undefined,
      richMetadataFetchedAt: richMetadata ? new Date() : null,
    },
  });

  return NextResponse.json({ item: toPublicItem(item), created: true }, { status: 201 });
}
