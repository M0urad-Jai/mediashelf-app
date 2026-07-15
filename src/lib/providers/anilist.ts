import { ExternalResult } from "./types";

const QUERY = `
query ($search: String) {
  Page(perPage: 12) {
    media(search: $search, type: ANIME) {
      id
      title { romaji english }
      startDate { year }
      genres
      description(asHtml: false)
      coverImage { medium }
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
  coverImage: { medium: string | null };
  studios: { nodes: { name: string }[] };
  siteUrl: string;
};

export async function searchAnime(query: string): Promise<ExternalResult[]> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { search: query } }),
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const media: AniListMedia[] = data?.data?.Page?.media ?? [];

  return media.map((m) => ({
    externalSource: "ANILIST" as const,
    externalId: String(m.id),
    title: m.title.english || m.title.romaji,
    creator: m.studios?.nodes?.[0]?.name ?? null,
    year: m.startDate?.year ?? null,
    genre: m.genres?.[0] ?? null,
    coverUrl: m.coverImage?.medium ?? null,
    overview: m.description ? m.description.replace(/<[^>]+>/g, "").slice(0, 600) : null,
    externalUrl: m.siteUrl,
  }));
}
