import { ExternalResult } from "./types";

// AniList's GraphQL API (https://anilist.co/graphql) — public, no API key,
// and considerably more reliable than Jikan/MyAnimeList's REST wrapper in
// practice (higher, clearer rate limits: 90 req/min, with rate-limit
// headers you can actually read, versus Jikan's ~3 req/sec shared across
// every unauthenticated user of that service).
const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const QUERY = `
query ($search: String) {
  Page(perPage: 12) {
    media(search: $search, type: ANIME) {
      id
      title { romaji english }
      startDate { year }
      genres
      description(asHtml: false)
      coverImage { medium large }
      studios(isMain: true) { nodes { name } }
      siteUrl
    }
  }
}`;

type AniListMedia = {
  id: number;
  title: { romaji: string; english: string | null };
  startDate: { year: number | null };
  genres: string[];
  description: string | null;
  coverImage: { medium: string | null; large: string | null };
  studios: { nodes: { name: string }[] };
  siteUrl: string;
};

type AniListResponse = {
  data?: { Page?: { media?: AniListMedia[] } };
  errors?: { message: string }[];
};

export async function searchAnime(query: string): Promise<ExternalResult[]> {
  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { search: query } }),
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      // If anime search "isn't working", check the server terminal for
      // this line first — it'll say whether AniList is rate-limiting you
      // (429), rejecting the query (4xx), or erroring (5xx).
      const body = await res.text().catch(() => "");
      console.error(
        `AniList searchAnime failed: ${res.status} ${res.statusText} for query "${query}". Response: ${body.slice(0, 300)}`
      );
      return [];
    }

    const data: AniListResponse = await res.json();
    if (data.errors?.length) {
      console.error(`AniList searchAnime returned errors for query "${query}":`, data.errors);
      return [];
    }

    const media = data?.data?.Page?.media ?? [];

    return media.map((m) => ({
      externalSource: "ANILIST" as const,
      externalId: String(m.id),
      title: m.title.english || m.title.romaji,
      creator: m.studios?.nodes?.[0]?.name ?? null,
      year: m.startDate?.year ?? null,
      genre: m.genres?.[0] ?? null,
      coverUrl: m.coverImage?.large ?? m.coverImage?.medium ?? null,
      overview: m.description ? m.description.replace(/<[^>]+>/g, "").slice(0, 600) : null,
      externalUrl: m.siteUrl,
    }));
  } catch (err) {
    // Network-level failure (DNS, connection refused, timeout, etc.) — if
    // you're self-hosting somewhere with restricted outbound network
    // access, this is the line that will tell you.
    console.error(`AniList searchAnime failed for query "${query}":`, err);
    return [];
  }
}
