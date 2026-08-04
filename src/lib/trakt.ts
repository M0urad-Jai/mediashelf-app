import { MediaItem, MediaType } from "@prisma/client";

// Trakt only models movies/shows; this app also tracks books, albums,
// games and manga, so the same {type: {...}} envelope is extended to
// those resource names rather than dropping them.
export const RESOURCE_TO_TYPE: Record<string, MediaType> = {
  movies: "MOVIE",
  shows: "SHOW",
  anime: "ANIME",
  books: "BOOK",
  albums: "ALBUM",
  games: "GAME",
  manga: "MANGA",
};

export const TYPE_TO_RESOURCE: Record<MediaType, string> = {
  MOVIE: "movies",
  SHOW: "shows",
  ANIME: "anime",
  BOOK: "books",
  ALBUM: "albums",
  GAME: "games",
  MANGA: "manga",
};

const TYPE_TO_KEY: Record<MediaType, string> = {
  MOVIE: "movie",
  SHOW: "show",
  ANIME: "show",
  BOOK: "book",
  ALBUM: "album",
  GAME: "game",
  MANGA: "book",
};

export function traktIds(item: Pick<MediaItem, "id" | "externalSource" | "externalId" | "externalIds">) {
  const ids: Record<string, string> = { trakt: item.id };
  const extra = (item.externalIds as Record<string, string> | null) ?? {};
  for (const [provider, id] of Object.entries(extra)) if (id) ids[provider] = id;
  if (item.externalSource && item.externalId) {
    const key = item.externalSource.toLowerCase();
    if (!ids[key]) ids[key] = item.externalId;
  }
  return ids;
}

/** e.g. { movie: { title, year, ids } } — Trakt's standard sync/search envelope. */
export function toTraktEnvelope(item: MediaItem) {
  return {
    [TYPE_TO_KEY[item.type]]: {
      title: item.title,
      year: item.year ?? null,
      ids: traktIds(item),
    },
  };
}
