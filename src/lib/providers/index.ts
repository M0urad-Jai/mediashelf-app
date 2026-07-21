import { MediaType } from "@prisma/client";
import { ExternalResult } from "./types";
import { searchBooks } from "./openLibrary";
import { searchMovies, searchShows } from "./tmdb";
import { searchAlbums } from "./musicbrainz";
import { searchAnime, searchManga } from "./anilist";
import { searchGames } from "./rawg";

export async function searchExternal(
  type: MediaType,
  query: string
): Promise<ExternalResult[]> {
  if (!query.trim()) return [];

  switch (type) {
    case "BOOK":
      return searchBooks(query);
    case "MOVIE":
      return searchMovies(query);
    case "SHOW":
      return searchShows(query);
    case "ALBUM":
      return searchAlbums(query);
    case "ANIME":
      return searchAnime(query);
    case "MANGA":
      return searchManga(query);
    case "GAME":
      return searchGames(query);
    default:
      return [];
  }
}
