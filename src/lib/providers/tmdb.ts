import { ExternalResult } from "./types";

type TmdbResult = {
  id: number;
  title?: string; // movies
  name?: string; // tv shows
  release_date?: string; // movies
  first_air_date?: string; // tv shows
  overview?: string;
  poster_path?: string | null;
  genre_ids?: number[];
};

// Minimal genre map for the handful of ids TMDB returns most often —
// avoids a second API round trip per search just to label genres.
const GENRE_MAP: Record<number, string> = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
  99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy",
  36: "History", 27: "Horror", 10402: "Music", 9648: "Mystery",
  10749: "Romance", 878: "Sci-Fi", 10770: "TV Movie", 53: "Thriller",
  10752: "War", 37: "Western", 10759: "Action & Adventure", 10762: "Kids",
  10763: "News", 10764: "Reality", 10765: "Sci-Fi & Fantasy", 10766: "Soap",
  10767: "Talk", 10768: "War & Politics",
};

async function tmdbSearch(kind: "movie" | "tv", query: string): Promise<ExternalResult[]> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return [];

  const url = `https://api.themoviedb.org/3/search/${kind}?api_key=${apiKey}&query=${encodeURIComponent(
    query
  )}`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();
  const results: TmdbResult[] = data.results ?? [];

  return results.slice(0, 12).map((r) => {
    const dateStr = r.release_date || r.first_air_date;
    return {
      externalSource: "TMDB" as const,
      externalId: String(r.id),
      title: (r.title || r.name || "Untitled") as string,
      // TMDB's search endpoint doesn't include director/creator credits —
      // that needs a separate /credits call per title, so this is left
      // for the user to fill in, same as a manual entry would be.
      creator: null,
      year: dateStr ? Number(dateStr.slice(0, 4)) : null,
      genre: r.genre_ids?.length ? GENRE_MAP[r.genre_ids[0]] ?? null : null,
      coverUrl: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : null,
      overview: r.overview || null,
      externalUrl: `https://www.themoviedb.org/${kind}/${r.id}`,
    };
  });
}

export const searchMovies = (query: string) => tmdbSearch("movie", query);
export const searchShows = (query: string) => tmdbSearch("tv", query);
