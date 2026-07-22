import { MediaItem } from "@prisma/client";

export function findItLink(
  item: Pick<MediaItem, "type" | "title" | "externalUrl" | "externalSource">
): {
  url: string;
  label: string;
} {
  if (item.externalUrl) {
    // Base the "view on..." label on the actual source the item was added
    // from, not just its type — anime is now added from TMDB by default,
    // but older libraries may still have anime items sourced from AniList.
    const label =
      item.externalSource === "TMDB"
        ? "View on TMDB"
        : item.externalSource === "OPEN_LIBRARY"
        ? "View on Open Library"
        : item.externalSource === "MUSICBRAINZ"
        ? "View on MusicBrainz"
        : item.externalSource === "RAWG"
        ? "View on RAWG"
        : item.externalSource === "ANILIST"
        ? "View on AniList"
        : "View source";
    return { url: item.externalUrl, label };
  }

  // No stored source (manually added item) — fall back to a search link
  // on the platform where you'd actually go watch/read/listen to it.
  const q = encodeURIComponent(item.title);
  switch (item.type) {
    case "MOVIE":
    case "SHOW":
    case "ANIME":
      // Anime is tracked as a show now — same "where to watch" fallback.
      return { url: `https://www.justwatch.com/us/search?q=${q}`, label: "Find where to watch" };
    case "BOOK":
      return { url: `https://openlibrary.org/search?q=${q}`, label: "Find where to read" };
    case "ALBUM":
      return { url: `https://open.spotify.com/search/${q}`, label: "Find where to listen" };
    case "MANGA":
      return { url: `https://anilist.co/search/manga?search=${q}`, label: "Find where to read" };
    case "GAME":
      return { url: `https://rawg.io/search?query=${q}`, label: "Find where to play" };
    default:
      return { url: `https://www.google.com/search?q=${q}`, label: "Search the web" };
  }
}
