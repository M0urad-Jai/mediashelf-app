import { MediaType } from "@prisma/client";
import { ExternalResult } from "@/lib/providers/types";
import { upgradeCoverUrl } from "@/lib/upgradeCoverUrl";

/**
 * Adds an external search result directly to the library — no review form,
 * no asking for year/rating/status/etc. Status defaults to "Planned",
 * everything else comes straight from the search result.
 *
 * For TMDB movies/shows this also makes one invisible extra call to pull
 * the full genre list + runtime (the search endpoint only returns one
 * genre and no runtime) — that's data enrichment, not a question to the
 * user, so it stays even though everything else about the "ask nothing"
 * flow doesn't.
 */
export async function quickAddItem(type: MediaType, result: ExternalResult): Promise<boolean> {
  let genre = result.genre || null;
  let genres: string | null = null;
  let runtimeMinutes: number | null = null;

  if ((type === "MOVIE" || type === "SHOW" || type === "ANIME") && result.externalSource === "TMDB" && result.externalId) {
    try {
      const res = await fetch(`/api/search/details?type=${type}&id=${result.externalId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.genres?.length) {
          genres = data.genres.join(", ");
          genre = genre || data.genres[0];
        }
        if (data.runtimeMinutes != null) runtimeMinutes = data.runtimeMinutes;
      }
    } catch {
      // Enrichment is a nice-to-have — fall through and add with what the
      // search result already gave us rather than blocking the add.
    }
  }

  const res = await fetch("/api/items", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type,
      title: result.title,
      creator: result.creator || null,
      year: result.year ?? null,
      genre,
      genres,
      runtimeMinutes,
      status: "PLANNED",
      rating: null,
      notes: null,
      progress: null,
      totalUnits: null,
      coverUrl: upgradeCoverUrl(result.externalSource, result.coverUrl),
      overview: result.overview,
      externalSource: result.externalSource,
      externalId: result.externalId,
      externalUrl: result.externalUrl,
    }),
  });

  return res.ok;
}