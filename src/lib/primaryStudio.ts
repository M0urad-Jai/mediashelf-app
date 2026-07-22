import type { MediaItem } from "@prisma/client";

/**
 * The "Studio Ghibli • 2001"-style credit line shown on ItemCard, one
 * level more specific than the generic `creator` field (which is a
 * director/author/artist depending on type, and is usually left null for
 * anything added via search since none of the search endpoints return
 * credits — see providers/*.ts tmdbSearch/searchAniList/etc.).
 *
 * Pulled from whatever's already cached in `richMetadata` (no extra
 * network call), with the specific field depending on the media type:
 *   - MOVIE:  first TMDB production company
 *   - SHOW:   first TMDB network, falling back to production company
 *   - ANIME:  main AniList studio (from the secondary AniList supplement),
 *             falling back to TMDB's production company/network, and to
 *             AniList's own `studios` field for legacy AniList-sourced
 *             anime items whose richMetadata has no TMDB `kind` at all
 *   - ALBUM:  first MusicBrainz label
 *   - BOOK:   first publisher from the representative Open Library edition
 *   - GAME:   first RAWG developer, falling back to publisher
 *   - MANGA:  no equivalent field — falls through to `creator` below
 *
 * Falls back to the item's own `creator` field when richMetadata has
 * nothing usable (no rich metadata fetched yet, manually-entered item,
 * or a type/provider combination with no studio-equivalent field).
 */
export function getPrimaryStudio(
  item: Pick<MediaItem, "type" | "externalSource" | "richMetadata" | "creator">
): string | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rich = item.richMetadata as any;

  if (rich) {
    switch (item.type) {
      case "MOVIE": {
        const name = rich.productionCompanies?.[0]?.name;
        if (name) return name;
        break;
      }
      case "SHOW": {
        const name = rich.networks?.[0]?.name ?? rich.productionCompanies?.[0]?.name;
        if (name) return name;
        break;
      }
      case "ANIME": {
        // TMDB-primary anime: prefer the AniList supplement's main studio,
        // falling back to TMDB's own network/production company.
        const aniStudios = rich.animeSupplement?.studios as { name: string; isMain: boolean }[] | undefined;
        const mainStudio = aniStudios?.find((s) => s.isMain)?.name ?? aniStudios?.[0]?.name;
        if (mainStudio) return mainStudio;
        const tmdbName = rich.networks?.[0]?.name ?? rich.productionCompanies?.[0]?.name;
        if (tmdbName) return tmdbName;
        // Legacy AniList-primary anime (richMetadata is an AniListRichDetails
        // payload directly, no TMDB `kind` field) — its own `studios` list.
        const legacyStudios = rich.studios as { name: string; isMain: boolean }[] | undefined;
        const legacyMain = legacyStudios?.find((s) => s.isMain)?.name ?? legacyStudios?.[0]?.name;
        if (legacyMain) return legacyMain;
        break;
      }
      case "ALBUM": {
        const name = rich.labels?.[0]?.name;
        if (name) return name;
        break;
      }
      case "BOOK": {
        const name = rich.editions?.[0]?.publishers?.[0];
        if (name) return name;
        break;
      }
      case "GAME": {
        const name = rich.developers?.[0] ?? rich.publishers?.[0];
        if (name) return name;
        break;
      }
      default:
        break;
    }
  }

  return item.creator || null;
}
