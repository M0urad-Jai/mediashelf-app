import { ExternalResult } from "./types";

// Jikan (https://jikan.moe) is an unofficial REST wrapper around the
// MyAnimeList (MAL) database. It's free and needs no API key, but it is
// rate-limited (~3 req/sec, ~60 req/min) and occasionally returns 429s
// under load, so we retry once with a short backoff before giving up.
const JIKAN_BASE = "https://api.jikan.moe/v4";

type JikanAnime = {
  mal_id: number;
  title: string;
  title_english: string | null;
  synopsis: string | null;
  year: number | null;
  aired: { prop: { from: { year: number | null } } };
  genres: { name: string }[];
  studios: { name: string }[];
  images: {
    webp?: { large_image_url?: string; image_url?: string };
    jpg?: { large_image_url?: string; image_url?: string };
  };
  url: string;
};

type JikanSearchResponse = {
  data: JikanAnime[];
};

async function fetchWithRetry(url: string, attempt = 0): Promise<Response> {
  const res = await fetch(url, { next: { revalidate: 3600 } });

  // Jikan returns 429 when the ~3req/s limit is hit. One short retry is
  // enough for interactive search — we don't want to stall the request
  // longer than that.
  if (res.status === 429 && attempt < 1) {
    await new Promise((r) => setTimeout(r, 800));
    return fetchWithRetry(url, attempt + 1);
  }

  return res;
}

export async function searchAnime(query: string): Promise<ExternalResult[]> {
  try {
    const url = `${JIKAN_BASE}/anime?q=${encodeURIComponent(query)}&limit=12&sfw=true`;
    const res = await fetchWithRetry(url);
    if (!res.ok) return [];

    const data: JikanSearchResponse = await res.json();
    const media = data?.data ?? [];

    return media.map((m) => ({
      externalSource: "JIKAN" as const,
      externalId: String(m.mal_id),
      title: m.title_english || m.title,
      creator: m.studios?.[0]?.name ?? null,
      year: m.year ?? m.aired?.prop?.from?.year ?? null,
      genre: m.genres?.[0]?.name ?? null,
      coverUrl:
        m.images?.webp?.large_image_url ??
        m.images?.jpg?.large_image_url ??
        m.images?.webp?.image_url ??
        m.images?.jpg?.image_url ??
        null,
      overview: m.synopsis ? m.synopsis.replace(/\s*\[Written by[^\]]*\]\s*$/i, "").slice(0, 600) : null,
      externalUrl: m.url,
    }));
  } catch (err) {
    console.error("Jikan searchAnime failed:", err);
    return [];
  }
}
