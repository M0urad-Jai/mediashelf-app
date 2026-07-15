import { ExternalResult } from "./types";

type OpenLibraryDoc = {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
};

export async function searchBooks(query: string): Promise<ExternalResult[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
    query
  )}&limit=12&fields=key,title,author_name,first_publish_year,cover_i,subject`;

  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = await res.json();
  const docs: OpenLibraryDoc[] = data.docs ?? [];

  return docs.map((doc) => ({
    externalSource: "OPEN_LIBRARY" as const,
    externalId: doc.key,
    title: doc.title,
    creator: doc.author_name?.[0] ?? null,
    year: doc.first_publish_year ?? null,
    genre: doc.subject?.[0] ?? null,
    coverUrl: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : null,
    overview: null, // Open Library's search endpoint doesn't return descriptions
    externalUrl: `https://openlibrary.org${doc.key}`,
  }));
}
