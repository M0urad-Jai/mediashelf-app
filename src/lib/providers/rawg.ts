import type { ExternalResult } from "./types";
import { withCache, cacheKey } from "@/lib/cache";

const BASE = "https://api.rawg.io/api";

export function searchGames(query: string): Promise<ExternalResult[]> {
  return withCache(cacheKey("rawg", "search", query), () => searchGamesRaw(query));
}

async function searchGamesRaw(query: string): Promise<ExternalResult[]> {
  const key = process.env.RAWG_API_KEY;
  if (!key) return [];
  const res = await fetch(`${BASE}/games?key=${key}&search=${encodeURIComponent(query)}&page_size=10`, {
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const d = await res.json();
  type Raw = { id: number; name: string; background_image: string | null; released: string | null; genres?: { name: string }[] };
  return (d.results ?? []).map((g: Raw) => ({
    externalSource: "RAWG" as const,
    externalId: String(g.id),
    title: g.name,
    creator: null,
    year: g.released ? Number(g.released.slice(0, 4)) : null,
    genre: g.genres?.[0]?.name ?? null,
    coverUrl: g.background_image,
    overview: null,
    externalUrl: `https://rawg.io/games/${g.id}`,
  }));
}

export type RawgRichDetails = {
  id: number;
  name: string;
  description: string | null;
  tagline: string | null;
  coverUrl: string | null;
  released: string | null;
  rating: number | null;
  ratingCount: number | null;
  metacritic: number | null;
  esrb: string | null;
  playtimeHours: number | null;
  developers: string[];
  publishers: string[];
  platforms: string[];
  genres: string[];
  tags: string[];
  stores: { name: string; url: string }[];
  website: string | null;
  screenshots: string[];
  trailers: { name: string; thumbnailUrl: string | null; videoUrl: string | null }[];
};

export function getRichDetails(id: string): Promise<RawgRichDetails | null> {
  return withCache(cacheKey("rawg", "rich", id), () => getRichDetailsRaw(id));
}

async function getRichDetailsRaw(id: string): Promise<RawgRichDetails | null> {
  const key = process.env.RAWG_API_KEY;
  if (!key) return null;

  const [detailsRes, shotsRes, moviesRes] = await Promise.all([
    fetch(`${BASE}/games/${id}?key=${key}`, { next: { revalidate: 86400 } }),
    fetch(`${BASE}/games/${id}/screenshots?key=${key}`, { next: { revalidate: 86400 } }),
    fetch(`${BASE}/games/${id}/movies?key=${key}`, { next: { revalidate: 86400 } }),
  ]);
  if (!detailsRes.ok) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d: any = await detailsRes.json();
  const shots = shotsRes.ok ? await shotsRes.json() : { results: [] };
  const movies = moviesRes.ok ? await moviesRes.json() : { results: [] };

  return {
    id: d.id,
    name: d.name,
    // RAWG has no separate tagline field — first sentence of the
    // description is the closest concise stand-in, used for card display.
    description: d.description_raw || null,
    tagline: d.description_raw ? d.description_raw.split(/(?<=[.!?])\s/)[0].slice(0, 140) : null,
    coverUrl: d.background_image || null,
    released: d.released || null,
    rating: d.rating || null,
    ratingCount: d.ratings_count ?? null,
    metacritic: d.metacritic ?? null,
    esrb: d.esrb_rating?.name ?? null,
    playtimeHours: d.playtime || null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    developers: (d.developers ?? []).map((x: any) => x.name),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    publishers: (d.publishers ?? []).map((x: any) => x.name),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    platforms: (d.platforms ?? []).map((p: any) => p.platform.name),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    genres: (d.genres ?? []).map((x: any) => x.name),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tags: (d.tags ?? []).slice(0, 10).map((x: any) => x.name),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    stores: (d.stores ?? []).map((s: any) => ({ name: s.store?.name ?? "Store", url: s.url })).filter((s: { url: string }) => s.url),
    website: d.website || null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    screenshots: (shots.results ?? []).map((s: any) => s.image),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    trailers: (movies.results ?? []).map((m: any) => ({
      name: m.name,
      thumbnailUrl: m.preview || null,
      videoUrl: m.data?.max || m.data?.["480"] || null,
    })),
  };
}
