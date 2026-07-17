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

export type MediaDetails = { runtimeMinutes: number | null; genres: string[] };

// Search results only carry one genre id and no runtime — this is a
// second lookup by TMDB id, called once when the user selects a search
// result to add (not for every row in the results list).
export async function getDetails(kind: "movie" | "tv", tmdbId: string): Promise<MediaDetails> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return { runtimeMinutes: null, genres: [] };

  const res = await fetch(`https://api.themoviedb.org/3/${kind}/${tmdbId}?api_key=${apiKey}`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) return { runtimeMinutes: null, genres: [] };
  const data = await res.json();

  const genres: string[] = (data.genres ?? []).map((g: { name: string }) => g.name);
  const runtimeMinutes: number | null =
    kind === "movie" ? data.runtime ?? null : data.episode_run_time?.[0] ?? null;

  return { runtimeMinutes, genres };
}

// TMDB's main details/search responses don't include the IMDb id — this is
// a separate lookup, used once on the detail page (not per search result).
export async function getImdbUrl(kind: "movie" | "tv", tmdbId: string): Promise<string | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return null;

  const res = await fetch(
    `https://api.themoviedb.org/3/${kind}/${tmdbId}/external_ids?api_key=${apiKey}`,
    { next: { revalidate: 86400 } }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data.imdb_id ? `https://www.imdb.com/title/${data.imdb_id}` : null;
}

export type CastMember = { name: string; character: string; profileUrl: string | null };
export type WatchProvider = { name: string; logoUrl: string | null };
export type WatchProviders = {
  stream: WatchProvider[];
  rentBuy: WatchProvider[];
  link: string | null;
};

// Cast credits aren't included in TMDB's search results — this is a
// separate lookup by the title's own TMDB id, used on the item detail
// page rather than in search results (where it'd mean one extra API call
// per result shown).
export async function getCredits(
  kind: "movie" | "tv",
  tmdbId: string
): Promise<CastMember[]> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return [];

  const res = await fetch(
    `https://api.themoviedb.org/3/${kind}/${tmdbId}/credits?api_key=${apiKey}`,
    { next: { revalidate: 86400 } }
  );
  if (!res.ok) return [];
  const data = await res.json();
  const cast: { name: string; character: string; profile_path: string | null }[] = data.cast ?? [];

  return cast.slice(0, 10).map((c) => ({
    name: c.name,
    character: c.character,
    profileUrl: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : null,
  }));
}

// Watch-provider data (streaming/rent/buy availability) is sourced from
// JustWatch via TMDB's API — TMDB's terms require crediting JustWatch and
// linking to their page for the title, which is exactly what the UI does.
export async function getWatchProviders(
  kind: "movie" | "tv",
  tmdbId: string,
  region = "US"
): Promise<WatchProviders> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return { stream: [], rentBuy: [], link: null };

  const res = await fetch(
    `https://api.themoviedb.org/3/${kind}/${tmdbId}/watch/providers?api_key=${apiKey}`,
    { next: { revalidate: 3600 } }
  );
  if (!res.ok) return { stream: [], rentBuy: [], link: null };
  const data = await res.json();
  const regionData = data.results?.[region];
  if (!regionData) return { stream: [], rentBuy: [], link: null };

  const mapProvider = (p: { provider_name: string; logo_path: string | null }): WatchProvider => ({
    name: p.provider_name,
    logoUrl: p.logo_path ? `https://image.tmdb.org/t/p/w45${p.logo_path}` : null,
  });

  return {
    stream: (regionData.flatrate ?? []).map(mapProvider),
    rentBuy: [
      ...(regionData.rent ?? []).map(mapProvider),
      ...(regionData.buy ?? []).map(mapProvider),
    ].filter((p, i, arr) => arr.findIndex((x) => x.name === p.name) === i), // de-dupe rent+buy overlap
    link: regionData.link ?? null,
  };
}
