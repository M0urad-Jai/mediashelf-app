import { ExternalResult } from "./types";
import { withCache, cacheKey } from "@/lib/cache";

type OpenLibraryDoc = {
  key: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
};

export function searchBooks(query: string): Promise<ExternalResult[]> {
  return withCache(cacheKey("openlibrary", "search", query), () => searchBooksRaw(query));
}

async function searchBooksRaw(query: string): Promise<ExternalResult[]> {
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

// ---------------------------------------------------------------------
// Rich details — Open Library splits everything across separate REST
// endpoints (Work, Author, Editions) rather than one combined response,
// so this is several requests: the work itself, then its authors and its
// editions in parallel once we know the work's data.
// ---------------------------------------------------------------------

type OpenLibraryLink = { title?: string; url: string };
type OpenLibraryWork = {
  title: string;
  description?: string | { value: string };
  subjects?: string[];
  subject_places?: string[];
  subject_times?: string[];
  subject_people?: string[];
  covers?: number[];
  first_publish_date?: string;
  links?: OpenLibraryLink[];
  authors?: { author: { key: string } }[];
};

type OpenLibraryAuthor = {
  name: string;
  bio?: string | { value: string };
  birth_date?: string;
  death_date?: string;
  photos?: number[];
};

type OpenLibraryEditionEntry = {
  key: string;
  title?: string;
  publish_date?: string;
  publishers?: string[];
  number_of_pages?: number;
  isbn_10?: string[];
  isbn_13?: string[];
  languages?: { key: string }[];
  covers?: number[];
  physical_format?: string;
};

export type OpenLibraryAuthorInfo = { name: string; bio: string | null; birthDate: string | null; deathDate: string | null; photoUrl: string | null; url: string };
export type OpenLibraryEdition = {
  key: string;
  title: string | null;
  publishDate: string | null;
  publishers: string[];
  pageCount: number | null;
  isbn10: string | null;
  isbn13: string | null;
  languages: string[];
  coverUrl: string | null;
  format: string | null;
};

export type OpenLibraryRichDetails = {
  key: string;
  title: string;
  description: string | null;
  subjects: string[];
  subjectPlaces: string[];
  subjectTimes: string[];
  subjectPeople: string[];
  coverUrl: string | null;
  firstPublishDate: string | null;
  links: { title: string; url: string }[];
  authors: OpenLibraryAuthorInfo[];
  editions: OpenLibraryEdition[];
  editionCount: number;
  url: string;
};

const OL_LANG_NAMES: Record<string, string> = {
  eng: "English", fre: "French", fra: "French", ger: "German", ita: "Italian",
  spa: "Spanish", por: "Portuguese", rus: "Russian", jpn: "Japanese", chi: "Chinese",
  ara: "Arabic", kor: "Korean", dut: "Dutch", swe: "Swedish", pol: "Polish",
};

function olText(v: string | { value: string } | undefined): string | null {
  if (!v) return null;
  return typeof v === "string" ? v : v.value;
}

export function getRichDetails(workKey: string): Promise<OpenLibraryRichDetails | null> {
  return withCache(cacheKey("openlibrary", "rich", workKey), () => getRichDetailsRaw(workKey));
}

async function getRichDetailsRaw(workKey: string): Promise<OpenLibraryRichDetails | null> {
  const res = await fetch(`https://openlibrary.org${workKey}.json`, { next: { revalidate: 86400 } });
  if (!res.ok) return null;
  const work: OpenLibraryWork = await res.json();

  const authorKeys = (work.authors ?? []).map((a) => a.author?.key).filter(Boolean) as string[];

  const [authors, editionsRes] = await Promise.all([
    Promise.all(
      authorKeys.slice(0, 8).map(async (key): Promise<OpenLibraryAuthorInfo | null> => {
        const r = await fetch(`https://openlibrary.org${key}.json`, { next: { revalidate: 86400 } });
        if (!r.ok) return null;
        const a: OpenLibraryAuthor = await r.json();
        return {
          name: a.name,
          bio: olText(a.bio),
          birthDate: a.birth_date ?? null,
          deathDate: a.death_date ?? null,
          photoUrl: a.photos?.[0] && a.photos[0] > 0 ? `https://covers.openlibrary.org/a/id/${a.photos[0]}-M.jpg` : null,
          url: `https://openlibrary.org${key}`,
        };
      })
    ),
    fetch(`https://openlibrary.org${workKey}/editions.json?limit=20`, { next: { revalidate: 86400 } }),
  ]);

  let editions: OpenLibraryEdition[] = [];
  let editionCount = 0;
  if (editionsRes.ok) {
    const editionsData: { entries?: OpenLibraryEditionEntry[]; size?: number } = await editionsRes.json();
    editionCount = editionsData.size ?? editionsData.entries?.length ?? 0;
    editions = (editionsData.entries ?? []).map((e) => ({
      key: e.key,
      title: e.title ?? null,
      publishDate: e.publish_date ?? null,
      publishers: e.publishers ?? [],
      pageCount: e.number_of_pages ?? null,
      isbn10: e.isbn_10?.[0] ?? null,
      isbn13: e.isbn_13?.[0] ?? null,
      languages: (e.languages ?? []).map((l) => OL_LANG_NAMES[l.key.replace("/languages/", "")] ?? l.key.replace("/languages/", "")),
      coverUrl: e.covers?.[0] && e.covers[0] > 0 ? `https://covers.openlibrary.org/b/id/${e.covers[0]}-M.jpg` : null,
      format: e.physical_format ?? null,
    }));
  }

  return {
    key: workKey,
    title: work.title,
    description: olText(work.description),
    subjects: work.subjects ?? [],
    subjectPlaces: work.subject_places ?? [],
    subjectTimes: work.subject_times ?? [],
    subjectPeople: work.subject_people ?? [],
    coverUrl: work.covers?.[0] && work.covers[0] > 0 ? `https://covers.openlibrary.org/b/id/${work.covers[0]}-L.jpg` : null,
    firstPublishDate: work.first_publish_date ?? null,
    links: (work.links ?? []).map((l) => ({ title: l.title || l.url, url: l.url })),
    authors: authors.filter((a): a is OpenLibraryAuthorInfo => a !== null),
    editions,
    editionCount,
    url: `https://openlibrary.org${workKey}`,
  };
}
