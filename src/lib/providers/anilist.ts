import { ExternalResult } from "./types";
import { withCache, cacheKey } from "@/lib/cache";

// AniList's GraphQL API (https://anilist.co/graphql) — public, no API key,
// and considerably more reliable than Jikan/MyAnimeList's REST wrapper in
// practice (higher, clearer rate limits: 90 req/min, with rate-limit
// headers you can actually read, versus Jikan's ~3 req/sec shared across
// every unauthenticated user of that service).
const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const ANIME_QUERY = `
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

const MANGA_QUERY = `
query ($search: String) {
  Page(perPage: 12) {
    media(search: $search, type: MANGA) {
      id
      title { romaji english }
      startDate { year }
      genres
      description(asHtml: false)
      coverImage { medium large }
      staff(sort: RELEVANCE) { edges { node { name { full } } } }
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
  studios?: { nodes: { name: string }[] };
  staff?: { edges: { node: { name: { full: string | null } } }[] };
  siteUrl: string;
};

type AniListResponse = {
  data?: { Page?: { media?: AniListMedia[] } };
  errors?: { message: string }[];
};

async function searchAniList(query: string, gqlQuery: string, label: string): Promise<ExternalResult[]> {
  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: gqlQuery, variables: { search: query } }),
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      // If search "isn't working", check the server terminal for this
      // line first — it'll say whether AniList is rate-limiting you
      // (429), rejecting the query (4xx), or erroring (5xx).
      const body = await res.text().catch(() => "");
      console.error(
        `AniList ${label} search failed: ${res.status} ${res.statusText} for query "${query}". Response: ${body.slice(0, 300)}`
      );
      return [];
    }

    const data: AniListResponse = await res.json();
    if (data.errors?.length) {
      console.error(`AniList ${label} search returned errors for query "${query}":`, data.errors);
      return [];
    }

    const media = data?.data?.Page?.media ?? [];

    return media.map((m) => ({
      externalSource: "ANILIST" as const,
      externalId: String(m.id),
      title: m.title.english || m.title.romaji,
      creator: m.studios?.nodes?.[0]?.name ?? m.staff?.edges?.[0]?.node?.name?.full ?? null,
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
    console.error(`AniList ${label} search failed for query "${query}":`, err);
    return [];
  }
}

export function searchAnime(query: string): Promise<ExternalResult[]> {
  return withCache(cacheKey("anilist", "search", "anime", query), () => searchAniList(query, ANIME_QUERY, "anime"));
}

export function searchManga(query: string): Promise<ExternalResult[]> {
  return withCache(cacheKey("anilist", "search", "manga", query), () => searchAniList(query, MANGA_QUERY, "manga"));
}

// ---------------------------------------------------------------------
// Anime supplement — TMDB is now the primary metadata source for anime
// (seasons/episodes/images/tracking all come from TMDB, same as any
// other TV show). AniList is kept only as a secondary enrichment source
// for the handful of fields TMDB doesn't have: studios, tags, source
// material, format (TV/movie/OVA/...), and AniList's own airing status.
// This does a lightweight title search to find the matching AniList
// entry, then pulls the full record for just those fields — best-effort,
// never blocks the TMDB-primary flow if it fails or finds nothing.
// ---------------------------------------------------------------------

const ANIME_MATCH_QUERY = `
query ($search: String) {
  Page(perPage: 5) {
    media(search: $search, type: ANIME) {
      id
      title { romaji english }
      startDate { year }
    }
  }
}`;

export type AnimeSupplement = {
  anilistId: number;
  format: string | null;
  source: string | null;
  status: string | null;
  season: string | null;
  seasonYear: number | null;
  studios: { id: number; name: string; siteUrl: string; isMain: boolean }[];
  tags: AniListTag[];
  siteUrl: string;
};

// `title`/`year` should be the TMDB title/first-air-year for the item
// being enriched — used to pick the best AniList match out of the search
// candidates (AniList search is fuzzy and can return several results for
// a common title).
export function getAnimeSupplement(title: string, year: number | null): Promise<AnimeSupplement | null> {
  return withCache(cacheKey("anilist", "supplement", title, year ?? "any"), () => getAnimeSupplementRaw(title, year));
}

async function getAnimeSupplementRaw(title: string, year: number | null): Promise<AnimeSupplement | null> {
  try {
    const searchRes = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: ANIME_MATCH_QUERY, variables: { search: title } }),
      next: { revalidate: 86400 },
    });
    if (!searchRes.ok) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const searchJson: any = await searchRes.json();
    const candidates: { id: number; title: { romaji: string; english: string | null }; startDate: { year: number | null } }[] =
      searchJson?.data?.Page?.media ?? [];
    if (!candidates.length) return null;

    const match = (year ? candidates.find((c) => c.startDate?.year === year) : null) ?? candidates[0];

    const full = await getRichDetails(String(match.id));
    if (!full) return null;

    return {
      anilistId: full.id,
      format: full.format,
      source: full.source,
      status: full.status,
      season: full.season,
      seasonYear: full.seasonYear,
      studios: full.studios,
      tags: full.tags,
      siteUrl: full.siteUrl,
    };
  } catch (err) {
    // Best-effort enrichment — TMDB stays the primary source either way.
    console.error(`AniList anime supplement lookup failed for "${title}":`, err);
    return null;
  }
}

// ---------------------------------------------------------------------
// Rich details — AniList's GraphQL API lets us ask for essentially
// everything about a title (studios, full staff, voice actors,
// characters, relations, recommendations, airing schedule, rankings,
// stats, external links, trailer, tags) in a single request, unlike
// TMDB/Open Library/MusicBrainz's REST APIs which need several.
// ---------------------------------------------------------------------

const DETAILS_QUERY = `
query ($id: Int) {
  Media(id: $id) {
    id
    title { romaji english native }
    format
    status
    description(asHtml: false)
    startDate { year month day }
    endDate { year month day }
    season
    seasonYear
    episodes
    duration
    chapters
    volumes
    source
    hashtag
    countryOfOrigin
    isAdult
    genres
    synonyms
    averageScore
    meanScore
    popularity
    favourites
    trending
    coverImage { extraLarge large medium color }
    bannerImage
    trailer { id site thumbnail }
    tags { name description rank isMediaSpoiler }
    studios { edges { isMain node { id name siteUrl } } }
    staff(sort: RELEVANCE, perPage: 15) {
      edges { role node { id name { full } image { medium } siteUrl } }
    }
    characters(sort: ROLE, perPage: 18) {
      edges {
        role
        node { id name { full } image { medium } siteUrl }
        voiceActors(language: JAPANESE) { id name { full } image { medium } siteUrl }
      }
    }
    relations {
      edges {
        relationType
        node { id title { romaji english } type format coverImage { extraLarge large medium } siteUrl }
      }
    }
    recommendations(sort: RATING_DESC, perPage: 10) {
      nodes { rating mediaRecommendation { id type title { romaji english } coverImage { extraLarge large medium } siteUrl } }
    }
    rankings { rank type context year season allTime }
    stats { scoreDistribution { score amount } statusDistribution { status amount } }
    externalLinks { site url icon }
    streamingEpisodes { title thumbnail url site }
    airingSchedule(perPage: 1, notYetAired: true) { nodes { episode airingAt } }
    nextAiringEpisode { episode airingAt timeUntilAiring }
    siteUrl
  }
}`;

export type AniListPerson = { id: number; name: string; imageUrl: string | null; siteUrl: string | null; role: string | null };
export type AniListCharacter = { id: number; name: string; imageUrl: string | null; siteUrl: string | null; role: string; voiceActors: AniListPerson[] };
export type AniListRelation = { id: number; title: string; type: string; format: string | null; coverUrl: string | null; siteUrl: string | null; relationType: string };
export type AniListRecommendation = { id: number; type: string; title: string; coverUrl: string | null; siteUrl: string | null; rating: number };
export type AniListTag = { name: string; description: string | null; rank: number; isSpoiler: boolean };
export type AniListExternalLink = { site: string; url: string; icon: string | null };
export type AniListStreamingEpisode = { title: string; thumbnailUrl: string | null; url: string; site: string };

export type AniListRichDetails = {
  id: number;
  titleRomaji: string;
  titleEnglish: string | null;
  titleNative: string | null;
  synonyms: string[];
  format: string | null;
  status: string | null;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  season: string | null;
  seasonYear: number | null;
  episodes: number | null;
  durationMinutes: number | null;
  chapters: number | null;
  volumes: number | null;
  source: string | null;
  countryOfOrigin: string | null;
  isAdult: boolean;
  genres: string[];
  averageScore: number | null;
  meanScore: number | null;
  popularity: number | null;
  favourites: number | null;
  trending: number | null;
  coverUrl: string | null;
  coverColor: string | null;
  bannerUrl: string | null;
  trailerUrl: string | null;
  tags: AniListTag[];
  studios: { id: number; name: string; siteUrl: string; isMain: boolean }[];
  staff: AniListPerson[];
  characters: AniListCharacter[];
  relations: AniListRelation[];
  recommendations: AniListRecommendation[];
  rankings: { rank: number; type: string; context: string; year: number | null; season: string | null; allTime: boolean }[];
  scoreDistribution: { score: number; amount: number }[];
  statusDistribution: { status: string; amount: number }[];
  externalLinks: AniListExternalLink[];
  streamingEpisodes: AniListStreamingEpisode[];
  nextAiringEpisode: { episode: number; airingAt: number } | null;
  siteUrl: string;
};

function formatAniListDate(d: { year: number | null; month: number | null; day: number | null } | null): string | null {
  if (!d?.year) return null;
  const parts = [d.year, d.month, d.day].filter((n): n is number => n != null);
  return parts.map((n, i) => (i === 0 ? String(n) : String(n).padStart(2, "0"))).join("-");
}

export function getRichDetails(anilistId: string): Promise<AniListRichDetails | null> {
  return withCache(cacheKey("anilist", "rich", anilistId), () => getRichDetailsRaw(anilistId));
}

async function getRichDetailsRaw(anilistId: string): Promise<AniListRichDetails | null> {
  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: DETAILS_QUERY, variables: { id: Number(anilistId) } }),
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const json: any = await res.json();
    const m = json?.data?.Media;
    if (!m) return null;

    return {
      id: m.id,
      titleRomaji: m.title.romaji,
      titleEnglish: m.title.english,
      titleNative: m.title.native,
      synonyms: m.synonyms ?? [],
      format: m.format ?? null,
      status: m.status ?? null,
      description: m.description ? m.description.replace(/<[^>]+>/g, "") : null,
      startDate: formatAniListDate(m.startDate),
      endDate: formatAniListDate(m.endDate),
      season: m.season ?? null,
      seasonYear: m.seasonYear ?? null,
      episodes: m.episodes ?? null,
      durationMinutes: m.duration ?? null,
      chapters: m.chapters ?? null,
      volumes: m.volumes ?? null,
      source: m.source ?? null,
      countryOfOrigin: m.countryOfOrigin ?? null,
      isAdult: !!m.isAdult,
      genres: m.genres ?? [],
      averageScore: m.averageScore ?? null,
      meanScore: m.meanScore ?? null,
      popularity: m.popularity ?? null,
      favourites: m.favourites ?? null,
      trending: m.trending ?? null,
      coverUrl: m.coverImage?.extraLarge ?? m.coverImage?.large ?? null,
      coverColor: m.coverImage?.color ?? null,
      bannerUrl: m.bannerImage ?? null,
      trailerUrl: m.trailer?.site === "youtube" ? `https://www.youtube.com/watch?v=${m.trailer.id}` : m.trailer?.id ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tags: (m.tags ?? []).map((t: any) => ({ name: t.name, description: t.description, rank: t.rank, isSpoiler: t.isMediaSpoiler })),
      studios: (m.studios?.edges ?? []).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e: any) => ({ id: e.node.id, name: e.node.name, siteUrl: e.node.siteUrl, isMain: e.isMain })
      ),
      staff: (m.staff?.edges ?? []).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e: any) => ({ id: e.node.id, name: e.node.name.full, imageUrl: e.node.image?.medium ?? null, siteUrl: e.node.siteUrl, role: e.role })
      ),
      characters: (m.characters?.edges ?? []).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e: any) => ({
          id: e.node.id,
          name: e.node.name.full,
          imageUrl: e.node.image?.medium ?? null,
          siteUrl: e.node.siteUrl,
          role: e.role,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          voiceActors: (e.voiceActors ?? []).map((va: any) => ({
            id: va.id,
            name: va.name.full,
            imageUrl: va.image?.medium ?? null,
            siteUrl: va.siteUrl,
            role: null,
          })),
        })
      ),
      relations: (m.relations?.edges ?? []).map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e: any) => ({
          id: e.node.id,
          title: e.node.title.english || e.node.title.romaji,
          type: e.node.type,
          format: e.node.format,
          coverUrl: e.node.coverImage?.extraLarge ?? e.node.coverImage?.large ?? e.node.coverImage?.medium ?? null,
          siteUrl: e.node.siteUrl,
          relationType: e.relationType,
        })
      ),
      recommendations: (m.recommendations?.nodes ?? [])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((n: any) => n.mediaRecommendation)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((n: any) => ({
          id: n.mediaRecommendation.id,
          type: n.mediaRecommendation.type,
          title: n.mediaRecommendation.title.english || n.mediaRecommendation.title.romaji,
          coverUrl:
            n.mediaRecommendation.coverImage?.extraLarge ?? n.mediaRecommendation.coverImage?.large ?? n.mediaRecommendation.coverImage?.medium ?? null,
          siteUrl: n.mediaRecommendation.siteUrl,
          rating: n.rating,
        })),
      rankings: m.rankings ?? [],
      scoreDistribution: m.stats?.scoreDistribution ?? [],
      statusDistribution: m.stats?.statusDistribution ?? [],
      externalLinks: m.externalLinks ?? [],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      streamingEpisodes: (m.streamingEpisodes ?? []).map((s: any) => ({
        title: s.title,
        thumbnailUrl: s.thumbnail,
        url: s.url,
        site: s.site,
      })),
      nextAiringEpisode: m.nextAiringEpisode ? { episode: m.nextAiringEpisode.episode, airingAt: m.nextAiringEpisode.airingAt } : null,
      siteUrl: m.siteUrl,
    };
  } catch (err) {
    console.error(`AniList rich details failed for id "${anilistId}":`, err);
    return null;
  }
}
