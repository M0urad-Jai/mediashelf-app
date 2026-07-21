import { MediaItem } from "@prisma/client";

export function findItLink(item: Pick<MediaItem, "type" | "title" | "externalUrl">): {
  url: string;
  label: string;
} {
  if (item.externalUrl) {
    const label =
      item.type === "MOVIE" || item.type === "SHOW"
        ? "View on TMDB"
        : item.type === "BOOK"
        ? "View on Open Library"
        : item.type === "ALBUM"
        ? "View on MusicBrainz"
        : item.type === "GAME"
        ? "View on RAWG"
        : "View on AniList";
    return { url: item.externalUrl, label };
  }

  // No stored source (manually added item) — fall back to a search link
  // on the platform where you'd actually go watch/read/listen to it.
  const q = encodeURIComponent(item.title);
  switch (item.type) {
    case "MOVIE":
    case "SHOW":
      return { url: `https://www.justwatch.com/us/search?q=${q}`, label: "Find where to watch" };
    case "BOOK":
      return { url: `https://openlibrary.org/search?q=${q}`, label: "Find where to read" };
    case "ALBUM":
      return { url: `https://open.spotify.com/search/${q}`, label: "Find where to listen" };
    case "ANIME":
      return { url: `https://anilist.co/search/anime?search=${q}`, label: "Find where to watch" };
    case "MANGA":
      return { url: `https://anilist.co/search/manga?search=${q}`, label: "Find where to read" };
    case "GAME":
      return { url: `https://rawg.io/search?query=${q}`, label: "Find where to play" };
    default:
      return { url: `https://www.google.com/search?q=${q}`, label: "Search the web" };
  }
}
