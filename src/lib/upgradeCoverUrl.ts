import { ExternalResult } from "./providers/types";

/**
 * Search results intentionally use small/thumbnail image sizes (they're
 * rendered at ~40px wide in the search dropdown, so there's no reason to
 * pull a full-size image just to show a list of candidates). The problem
 * is that same thumbnail URL was getting saved verbatim as the item's
 * permanent `coverUrl` — so the poster card and detail page were stuck
 * showing a search-result-sized thumbnail forever.
 *
 * This bumps each provider's URL to a larger size tier of the *same*
 * image right before it's persisted, so search stays fast/light and the
 * saved library item gets a proper-resolution cover.
 */
export function upgradeCoverUrl(
  source: ExternalResult["externalSource"],
  coverUrl: string | null
): string | null {
  if (!coverUrl) return coverUrl;

  switch (source) {
    case "TMDB":
      // Matches whatever size tier the URL came in at — w185 from
      // recommendations/similar, w342 from search, w500 from rich
      // details — and bumps all of them to the same w780 tier search
      // results already get. TMDB also serves w1280/original, but w780
      // is plenty for a poster card without pulling multi-MB images.
      return coverUrl.replace(/\/t\/p\/w\d+\//, "/t/p/w780/");

    case "OPEN_LIBRARY":
      // -M (medium, search) -> -L (large).
      return coverUrl.replace(/-M\.jpg$/, "-L.jpg");

    case "MUSICBRAINZ":
      // Cover Art Archive front-250 (search) -> front-500.
      return coverUrl.replace(/-250$/, "-500");

    case "ANILIST":
      // AniList search results already request the "large" variant.
      return coverUrl;

    default:
      return coverUrl;
  }
}