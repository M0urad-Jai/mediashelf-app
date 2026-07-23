import { ExternalResult } from "./types";
import { withCache, cacheKey } from "@/lib/cache";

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

function tmdbSearch(kind: "movie" | "tv", query: string): Promise<ExternalResult[]> {
  return withCache(cacheKey("tmdb", "search", kind, query), () => tmdbSearchRaw(kind, query));
}

async function tmdbSearchRaw(kind: "movie" | "tv", query: string): Promise<ExternalResult[]> {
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
// Anime is treated as a TV show on TMDB (no separate content type there) —
// same search endpoint, same result shape, so it flows through every
// downstream piece (add flow, rich details, seasons/episodes) exactly like
// a SHOW does.
export const searchAnime = (query: string) => tmdbSearch("tv", query);

export type MediaDetails = { runtimeMinutes: number | null; genres: string[] };

// Search results only carry one genre id and no runtime — this is a
// second lookup by TMDB id, called once when the user selects a search
// result to add (not for every row in the results list).
export function getDetails(kind: "movie" | "tv", tmdbId: string): Promise<MediaDetails> {
  return withCache(cacheKey("tmdb", "details", kind, tmdbId), () => getDetailsRaw(kind, tmdbId));
}

async function getDetailsRaw(kind: "movie" | "tv", tmdbId: string): Promise<MediaDetails> {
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
export function getImdbUrl(kind: "movie" | "tv", tmdbId: string): Promise<string | null> {
  return withCache(cacheKey("tmdb", "imdb", kind, tmdbId), () => getImdbUrlRaw(kind, tmdbId));
}

async function getImdbUrlRaw(kind: "movie" | "tv", tmdbId: string): Promise<string | null> {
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

// ---------------------------------------------------------------------
// Rich details — everything TMDB exposes for a title, in as close to one
// request as TMDB's API allows. `append_to_response` bundles what would
// otherwise be 7+ separate endpoint calls (credits, videos, images,
// keywords, recommendations, similar, external_ids, release
// certifications, watch providers) into a single response.
// ---------------------------------------------------------------------

const IMG = {
  poster: (p: string | null | undefined, size = "w500") => (p ? `https://image.tmdb.org/t/p/${size}${p}` : null),
  backdrop: (p: string | null | undefined, size = "w1280") => (p ? `https://image.tmdb.org/t/p/${size}${p}` : null),
  profile: (p: string | null | undefined, size = "w185") => (p ? `https://image.tmdb.org/t/p/${size}${p}` : null),
  logo: (p: string | null | undefined, size = "w300") => (p ? `https://image.tmdb.org/t/p/${size}${p}` : null),
};

export type TmdbGenre = { id: number; name: string };
export type TmdbCompany = { id: number; name: string; logoUrl: string | null; originCountry: string | null };
export type TmdbCountry = { iso: string; name: string };
export type TmdbLanguage = { iso: string; name: string };
export type TmdbCastMember = { id: number; name: string; character: string; profileUrl: string | null; order: number };
export type TmdbCrewMember = { id: number; name: string; job: string; department: string; profileUrl: string | null };
export type TmdbVideo = { id: string; key: string; name: string; site: string; type: string; official: boolean; url: string | null; thumbnailUrl: string | null };
export type TmdbImage = { url: string; width: number; height: number; aspectRatio: number; language: string | null };
export type TmdbKeyword = { id: number; name: string };
export type TmdbCollection = { id: number; name: string; posterUrl: string | null; backdropUrl: string | null };
export type TmdbRelatedTitle = { id: number; title: string; posterUrl: string | null; year: number | null; voteAverage: number | null };
export type TmdbSeasonSummary = { seasonNumber: number; name: string; episodeCount: number; airDate: string | null; posterUrl: string | null; overview: string | null };
export type TmdbEpisode = { episodeNumber: number; name: string; overview: string | null; airDate: string | null; stillUrl: string | null; runtimeMinutes: number | null; voteAverage: number | null };
export type TmdbExternalIds = { imdbUrl: string | null; wikidataUrl: string | null; facebookUrl: string | null; instagramUrl: string | null; twitterUrl: string | null };

export type TmdbRichDetails = {
  kind: "movie" | "tv";
  id: number;
  title: string;
  originalTitle: string | null;
  tagline: string | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  runtimeMinutes: number | null;
  status: string | null;
  genres: TmdbGenre[];
  spokenLanguages: TmdbLanguage[];
  productionCompanies: TmdbCompany[];
  productionCountries: TmdbCountry[];
  budget: number | null;
  revenue: number | null;
  certification: string | null;
  voteAverage: number | null;
  voteCount: number | null;
  popularity: number | null;
  homepage: string | null;
  directors: TmdbCrewMember[];
  writers: TmdbCrewMember[];
  producers: TmdbCrewMember[];
  cast: TmdbCastMember[];
  crew: TmdbCrewMember[];
  collection: TmdbCollection | null;
  trailers: TmdbVideo[];
  otherVideos: TmdbVideo[];
  backdrops: TmdbImage[];
  posters: TmdbImage[];
  logos: TmdbImage[];
  recommendations: TmdbRelatedTitle[];
  similar: TmdbRelatedTitle[];
  keywords: TmdbKeyword[];
  externalIds: TmdbExternalIds;
  watchProviders: WatchProviders;
  // TV only
  seasons: TmdbSeasonSummary[];
  numberOfSeasons: number | null;
  numberOfEpisodes: number | null;
  networks: TmdbCompany[];
  createdBy: { id: number; name: string; profileUrl: string | null }[];
  inProduction: boolean | null;
  originCountry: string[];
  originalLanguage: string | null;
};

function mapWatchProviders(regionData: {
  flatrate?: { provider_name: string; logo_path: string | null }[];
  rent?: { provider_name: string; logo_path: string | null }[];
  buy?: { provider_name: string; logo_path: string | null }[];
  link?: string;
} | undefined): WatchProviders {
  if (!regionData) return { stream: [], rentBuy: [], link: null };
  const mapProvider = (p: { provider_name: string; logo_path: string | null }): WatchProvider => ({
    name: p.provider_name,
    logoUrl: IMG.logo(p.logo_path, "w92"),
  });
  return {
    stream: (regionData.flatrate ?? []).map(mapProvider),
    rentBuy: [...(regionData.rent ?? []).map(mapProvider), ...(regionData.buy ?? []).map(mapProvider)].filter(
      (p, i, arr) => arr.findIndex((x) => x.name === p.name) === i
    ),
    link: regionData.link ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getRichDetails(kind: "movie" | "tv", tmdbId: string, region = "US"): Promise<TmdbRichDetails | null> {
  return withCache(cacheKey("tmdb", "rich", kind, tmdbId, region), () => getRichDetailsRaw(kind, tmdbId, region));
}

async function getRichDetailsRaw(kind: "movie" | "tv", tmdbId: string, region = "US"): Promise<TmdbRichDetails | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return null;

  const append =
    kind === "movie"
      ? "credits,videos,images,keywords,recommendations,similar,external_ids,release_dates,watch/providers"
      : "credits,videos,images,keywords,recommendations,similar,external_ids,content_ratings,watch/providers";

  const url = `https://api.themoviedb.org/3/${kind}/${tmdbId}?api_key=${apiKey}&append_to_response=${append}&include_image_language=en,null`;
  const res = await fetch(url, { next: { revalidate: 86400 } });
  if (!res.ok) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = await res.json();

  const certification: string | null =
    kind === "movie"
      ? d.release_dates?.results?.find((r: { iso_3166_1: string }) => r.iso_3166_1 === region)?.release_dates?.find(
          (rd: { certification: string }) => rd.certification
        )?.certification ?? null
      : d.content_ratings?.results?.find((r: { iso_3166_1: string }) => r.iso_3166_1 === region)?.rating ?? null;

  const crew: TmdbCrewMember[] = (d.credits?.crew ?? []).map((c: { id: number; name: string; job: string; department: string; profile_path: string | null }) => ({
    id: c.id,
    name: c.name,
    job: c.job,
    department: c.department,
    profileUrl: IMG.profile(c.profile_path),
  }));

  const videos: TmdbVideo[] = (d.videos?.results ?? []).map((v: { id: string; key: string; name: string; site: string; type: string; official: boolean }) => ({
    id: v.id,
    key: v.key,
    name: v.name,
    site: v.site,
    type: v.type,
    official: v.official,
    url: v.site === "YouTube" ? `https://www.youtube.com/watch?v=${v.key}` : null,
    // YouTube serves a thumbnail at this fixed URL for any video id, no
    // separate API call needed — hqdefault is guaranteed to exist (unlike
    // maxresdefault, which 404s for lower-resolution uploads).
    thumbnailUrl: v.site === "YouTube" ? `https://img.youtube.com/vi/${v.key}/hqdefault.jpg` : null,
  }));

  const mapRelated = (r: { id: number; title?: string; name?: string; poster_path: string | null; release_date?: string; first_air_date?: string; vote_average: number | null }): TmdbRelatedTitle => ({
    id: r.id,
    title: r.title || r.name || "Untitled",
    posterUrl: IMG.poster(r.poster_path, "w185"),
    year: (r.release_date || r.first_air_date) ? Number((r.release_date || r.first_air_date)!.slice(0, 4)) : null,
    voteAverage: r.vote_average ?? null,
  });

  const mapImage = (i: { file_path: string; width: number; height: number; aspect_ratio: number; iso_639_1: string | null }, size: string): TmdbImage => ({
    url: `https://image.tmdb.org/t/p/${size}${i.file_path}`,
    width: i.width,
    height: i.height,
    aspectRatio: i.aspect_ratio,
    language: i.iso_639_1,
  });

  return {
    kind,
    id: d.id,
    title: d.title || d.name || "Untitled",
    originalTitle: d.original_title || d.original_name || null,
    tagline: d.tagline || null,
    overview: d.overview || null,
    posterUrl: IMG.poster(d.poster_path),
    backdropUrl: IMG.backdrop(d.backdrop_path),
    releaseDate: d.release_date || d.first_air_date || null,
    runtimeMinutes: kind === "movie" ? d.runtime ?? null : d.episode_run_time?.[0] ?? null,
    status: d.status || null,
    genres: d.genres ?? [],
    spokenLanguages: (d.spoken_languages ?? []).map((l: { iso_639_1: string; english_name: string }) => ({ iso: l.iso_639_1, name: l.english_name })),
    productionCompanies: (d.production_companies ?? []).map((c: { id: number; name: string; logo_path: string | null; origin_country: string }) => ({
      id: c.id,
      name: c.name,
      logoUrl: IMG.logo(c.logo_path),
      originCountry: c.origin_country || null,
    })),
    productionCountries: (d.production_countries ?? []).map((c: { iso_3166_1: string; name: string }) => ({ iso: c.iso_3166_1, name: c.name })),
    budget: kind === "movie" ? d.budget || null : null,
    revenue: kind === "movie" ? d.revenue || null : null,
    certification,
    voteAverage: d.vote_average ?? null,
    voteCount: d.vote_count ?? null,
    popularity: d.popularity ?? null,
    homepage: d.homepage || null,
    directors: crew.filter((c) => c.job === "Director"),
    writers: crew.filter((c) => c.department === "Writing"),
    producers: crew.filter((c) => c.job === "Producer" || c.job === "Executive Producer"),
    cast: (d.credits?.cast ?? []).map((c: { id: number; name: string; character: string; profile_path: string | null; order: number }) => ({
      id: c.id,
      name: c.name,
      character: c.character,
      profileUrl: IMG.profile(c.profile_path),
      order: c.order,
    })),
    crew,
    collection: d.belongs_to_collection
      ? {
          id: d.belongs_to_collection.id,
          name: d.belongs_to_collection.name,
          posterUrl: IMG.poster(d.belongs_to_collection.poster_path),
          backdropUrl: IMG.backdrop(d.belongs_to_collection.backdrop_path),
        }
      : null,
    trailers: videos
      .filter((v) => v.type === "Trailer" && v.site === "YouTube")
      // Official trailer first — that's the one a fresh visitor to the
      // page should see (and click) by default, not whichever fan-made
      // or regional trailer TMDB happened to list first.
      .sort((a, b) => Number(b.official) - Number(a.official)),
    otherVideos: videos.filter((v) => !(v.type === "Trailer" && v.site === "YouTube")),
    backdrops: (d.images?.backdrops ?? []).slice(0, 20).map((i: never) => mapImage(i, "w780")),
    posters: (d.images?.posters ?? []).slice(0, 20).map((i: never) => mapImage(i, "w342")),
    logos: (d.images?.logos ?? []).slice(0, 10).map((i: never) => mapImage(i, "w300")),
    recommendations: (d.recommendations?.results ?? []).slice(0, 12).map(mapRelated),
    similar: (d.similar?.results ?? []).slice(0, 12).map(mapRelated),
    keywords: d.keywords?.keywords ?? d.keywords?.results ?? [],
    externalIds: {
      imdbUrl: d.external_ids?.imdb_id ? `https://www.imdb.com/title/${d.external_ids.imdb_id}` : null,
      wikidataUrl: d.external_ids?.wikidata_id ? `https://www.wikidata.org/wiki/${d.external_ids.wikidata_id}` : null,
      facebookUrl: d.external_ids?.facebook_id ? `https://facebook.com/${d.external_ids.facebook_id}` : null,
      instagramUrl: d.external_ids?.instagram_id ? `https://instagram.com/${d.external_ids.instagram_id}` : null,
      twitterUrl: d.external_ids?.twitter_id ? `https://twitter.com/${d.external_ids.twitter_id}` : null,
    },
    watchProviders: mapWatchProviders(d["watch/providers"]?.results?.[region]),
    seasons: (d.seasons ?? [])
      .filter((s: { season_number: number }) => s.season_number > 0 || d.seasons.length === 1)
      .map((s: { season_number: number; name: string; episode_count: number; air_date: string | null; poster_path: string | null; overview: string | null }) => ({
        seasonNumber: s.season_number,
        name: s.name,
        episodeCount: s.episode_count,
        airDate: s.air_date,
        posterUrl: IMG.poster(s.poster_path, "w185"),
        overview: s.overview || null,
      })),
    numberOfSeasons: d.number_of_seasons ?? null,
    numberOfEpisodes: d.number_of_episodes ?? null,
    networks: (d.networks ?? []).map((c: { id: number; name: string; logo_path: string | null; origin_country: string }) => ({
      id: c.id,
      name: c.name,
      logoUrl: IMG.logo(c.logo_path),
      originCountry: c.origin_country || null,
    })),
    createdBy: (d.created_by ?? []).map((c: { id: number; name: string; profile_path: string | null }) => ({
      id: c.id,
      name: c.name,
      profileUrl: IMG.profile(c.profile_path),
    })),
    inProduction: d.in_production ?? null,
    originCountry: d.origin_country ?? [],
    originalLanguage: d.original_language ?? null,
  };
}

// Full episode list for one season — kept separate from getRichDetails
// (rather than eagerly fetched for every season up front) since a long-
// running show can have dozens of seasons; the UI fetches this only when
// the user expands a given season.
export function getSeasonDetails(tvId: string, seasonNumber: number): Promise<TmdbEpisode[]> {
  return withCache(cacheKey("tmdb", "season", tvId, seasonNumber), () => getSeasonDetailsRaw(tvId, seasonNumber));
}

async function getSeasonDetailsRaw(tvId: string, seasonNumber: number): Promise<TmdbEpisode[]> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return [];

  const res = await fetch(`https://api.themoviedb.org/3/tv/${tvId}/season/${seasonNumber}?api_key=${apiKey}`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) return [];
  const d = await res.json();
  type RawEpisode = {
    episode_number: number;
    name: string;
    overview: string | null;
    air_date: string | null;
    still_path: string | null;
    runtime: number | null;
    vote_average: number | null;
  };
  return (d.episodes ?? []).map((e: RawEpisode) => ({
    episodeNumber: e.episode_number,
    name: e.name,
    overview: e.overview || null,
    airDate: e.air_date,
    stillUrl: IMG.backdrop(e.still_path, "w300"),
    runtimeMinutes: e.runtime,
    voteAverage: e.vote_average,
  }));
}

// ---------------------------------------------------------------------
// Person & collection pages — for making cast/crew and "part of a
// collection" clickable and land somewhere real, rather than just inert
// text. Both are single-request lookups (person's own append_to_response
// bundles their bio + full credit list; a collection response already
// includes all its member movies with no further fetch needed).
// ---------------------------------------------------------------------

export type TmdbPersonCredit = { id: number; title: string; character: string | null; job: string | null; posterUrl: string | null; year: number | null; mediaType: "movie" | "tv" };

export type TmdbPersonDetails = {
  id: number;
  name: string;
  biography: string | null;
  profileUrl: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  knownForDepartment: string | null;
  homepage: string | null;
  imdbUrl: string | null;
  credits: TmdbPersonCredit[];
};

export function getPersonDetails(personId: string): Promise<TmdbPersonDetails | null> {
  return withCache(cacheKey("tmdb", "person", personId), () => getPersonDetailsRaw(personId));
}

async function getPersonDetailsRaw(personId: string): Promise<TmdbPersonDetails | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return null;

  const res = await fetch(
    `https://api.themoviedb.org/3/person/${personId}?api_key=${apiKey}&append_to_response=combined_credits,external_ids`,
    { next: { revalidate: 86400 } }
  );
  if (!res.ok) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = await res.json();

  type RawCredit = {
    id: number;
    title?: string;
    name?: string;
    character?: string;
    job?: string;
    poster_path: string | null;
    release_date?: string;
    first_air_date?: string;
    media_type: "movie" | "tv";
    popularity: number;
  };
  const cast: RawCredit[] = d.combined_credits?.cast ?? [];
  const crew: RawCredit[] = d.combined_credits?.crew ?? [];
  const credits = [...cast, ...crew]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 40)
    .map((c) => ({
      id: c.id,
      title: c.title || c.name || "Untitled",
      character: c.character || null,
      job: c.job || null,
      posterUrl: IMG.poster(c.poster_path, "w185"),
      year: (c.release_date || c.first_air_date) ? Number((c.release_date || c.first_air_date)!.slice(0, 4)) : null,
      mediaType: c.media_type,
    }));

  return {
    id: d.id,
    name: d.name,
    biography: d.biography || null,
    profileUrl: IMG.profile(d.profile_path, "w300"),
    birthday: d.birthday || null,
    deathday: d.deathday || null,
    placeOfBirth: d.place_of_birth || null,
    knownForDepartment: d.known_for_department || null,
    homepage: d.homepage || null,
    imdbUrl: d.external_ids?.imdb_id ? `https://www.imdb.com/name/${d.external_ids.imdb_id}` : null,
    credits,
  };
}

export type TmdbCollectionMember = { id: number; title: string; posterUrl: string | null; year: number | null; overview: string | null; voteAverage: number | null };

export type TmdbCollectionDetails = {
  id: number;
  name: string;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  parts: TmdbCollectionMember[];
};

export function getCollectionDetails(collectionId: string): Promise<TmdbCollectionDetails | null> {
  return withCache(cacheKey("tmdb", "collection", collectionId), () => getCollectionDetailsRaw(collectionId));
}

async function getCollectionDetailsRaw(collectionId: string): Promise<TmdbCollectionDetails | null> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return null;

  const res = await fetch(`https://api.themoviedb.org/3/collection/${collectionId}?api_key=${apiKey}`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const d = await res.json();

  type RawPart = { id: number; title: string; poster_path: string | null; release_date?: string; overview: string | null; vote_average: number | null };
  const parts: RawPart[] = d.parts ?? [];

  return {
    id: d.id,
    name: d.name,
    overview: d.overview || null,
    posterUrl: IMG.poster(d.poster_path, "w342"),
    backdropUrl: IMG.backdrop(d.backdrop_path),
    parts: parts
      .filter((p) => p.release_date) // drop unreleased/announced entries with no date to sort by
      .sort((a, b) => (a.release_date || "").localeCompare(b.release_date || ""))
      .map((p) => ({
        id: p.id,
        title: p.title,
        posterUrl: IMG.poster(p.poster_path, "w342"),
        year: p.release_date ? Number(p.release_date.slice(0, 4)) : null,
        overview: p.overview || null,
        voteAverage: p.vote_average ?? null,
      })),
  };
}
