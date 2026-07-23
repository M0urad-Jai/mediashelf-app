import { ExternalResult } from "./types";
import { withCache, cacheKey } from "@/lib/cache";

type MbReleaseGroup = {
  id: string;
  title: string;
  "first-release-date"?: string;
  "artist-credit"?: { name: string }[];
  "primary-type"?: string;
};

// MusicBrainz asks all clients to identify themselves with a real
// User-Agent (including contact info) or requests may be throttled/blocked.
// Replace the contact string if you fork this for real use.
const USER_AGENT = "MediaShelf/0.1 (self-hosted media tracker; contact: none)";

export function searchAlbums(query: string): Promise<ExternalResult[]> {
  return withCache(cacheKey("musicbrainz", "search", query), () => searchAlbumsRaw(query));
}

async function searchAlbumsRaw(query: string): Promise<ExternalResult[]> {
  const url = `https://musicbrainz.org/ws/2/release-group/?query=${encodeURIComponent(
    `releasegroup:${query} AND primarytype:album`
  )}&fmt=json&limit=12`;

  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 3600 },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const groups: MbReleaseGroup[] = data["release-groups"] ?? [];

  return groups.map((g) => ({
    externalSource: "MUSICBRAINZ" as const,
    externalId: g.id,
    title: g.title,
    creator: g["artist-credit"]?.[0]?.name ?? null,
    year: g["first-release-date"] ? Number(g["first-release-date"].slice(0, 4)) : null,
    genre: g["primary-type"] || null,
    // Cover Art Archive doesn't guarantee art exists for every release
    // group — this URL 404s gracefully as a broken image if not, which
    // is an acceptable tradeoff to avoid an extra existence-check call.
    coverUrl: `https://coverartarchive.org/release-group/${g.id}/front-250`,
    overview: null,
    externalUrl: `https://musicbrainz.org/release-group/${g.id}`,
  }));
}

// ---------------------------------------------------------------------
// Rich details — MusicBrainz's data model splits an album across several
// entities (release-group → releases → recordings, plus the artist
// itself), so this is a small chain of requests rather than one. Kept
// sequential (not Promise.all'd wholesale) to stay well under
// MusicBrainz's ~1 req/sec unauthenticated rate limit.
// ---------------------------------------------------------------------

type MbArtistCredit = { name: string; artist: { id: string; name: string } };
type MbRelation = { type: string; url?: { resource: string } };
type MbTag = { name: string; count: number };
type MbReleaseGroupFull = {
  id: string;
  title: string;
  "primary-type"?: string;
  "secondary-types"?: string[];
  "first-release-date"?: string;
  "artist-credit"?: MbArtistCredit[];
  releases?: { id: string; title: string; date?: string; country?: string; status?: string }[];
  tags?: MbTag[];
  genres?: MbTag[];
  rating?: { value: number | null; "votes-count": number };
  relations?: MbRelation[];
  annotation?: string;
};

type MbTrack = { position: number; number: string; title: string; length: number | null; "artist-credit"?: MbArtistCredit[] };
type MbMedium = { format?: string; "track-count": number; tracks?: MbTrack[] };
type MbLabelInfo = { label?: { name: string }; "catalog-number"?: string };
type MbReleaseFull = {
  id: string;
  title: string;
  date?: string;
  country?: string;
  status?: string;
  packaging?: string;
  barcode?: string;
  media?: MbMedium[];
  "label-info"?: MbLabelInfo[];
};

type MbArtistFull = {
  id: string;
  name: string;
  type?: string;
  country?: string;
  disambiguation?: string;
  "life-span"?: { begin?: string; end?: string; ended?: boolean };
  tags?: MbTag[];
  genres?: MbTag[];
  relations?: MbRelation[];
};

export type MusicBrainzTrack = { position: number; number: string; title: string; durationMs: number | null; artist: string | null };
export type MusicBrainzRelease = { id: string; title: string; date: string | null; country: string | null; status: string | null };
export type MusicBrainzExternalLink = { type: string; url: string };

export type MusicBrainzRichDetails = {
  id: string;
  title: string;
  primaryType: string | null;
  secondaryTypes: string[];
  firstReleaseDate: string | null;
  artistName: string | null;
  artistId: string | null;
  tags: MbTag[];
  genres: MbTag[];
  rating: number | null;
  ratingVotes: number;
  externalLinks: MusicBrainzExternalLink[];
  annotation: string | null;
  coverUrl: string | null;
  otherReleases: MusicBrainzRelease[];
  // From the representative release
  tracks: MusicBrainzTrack[];
  discCount: number;
  labels: { name: string; catalogNumber: string | null }[];
  barcode: string | null;
  packaging: string | null;
  // Artist
  artist: {
    type: string | null;
    country: string | null;
    disambiguation: string | null;
    activeFrom: string | null;
    activeTo: string | null;
    ended: boolean;
    tags: MbTag[];
    genres: MbTag[];
    externalLinks: MusicBrainzExternalLink[];
  } | null;
};

function mapMbRelations(relations: MbRelation[] | undefined): MusicBrainzExternalLink[] {
  return (relations ?? [])
    .filter((r) => r.url?.resource)
    .map((r) => ({ type: r.type, url: r.url!.resource }));
}

export function getRichDetails(releaseGroupId: string): Promise<MusicBrainzRichDetails | null> {
  return withCache(cacheKey("musicbrainz", "rich", releaseGroupId), () => getRichDetailsRaw(releaseGroupId));
}

async function getRichDetailsRaw(releaseGroupId: string): Promise<MusicBrainzRichDetails | null> {
  const headers = { "User-Agent": USER_AGENT, Accept: "application/json" };

  const rgRes = await fetch(
    `https://musicbrainz.org/ws/2/release-group/${releaseGroupId}?fmt=json&inc=artist-credits+releases+tags+genres+ratings+url-rels+annotation`,
    { headers, next: { revalidate: 86400 } }
  );
  if (!rgRes.ok) return null;
  const rg: MbReleaseGroupFull = await rgRes.json();

  const artistCredit = rg["artist-credit"]?.[0];
  // Prefer an official release with the earliest date as the "representative"
  // one whose tracklist/labels we show — release-groups can bundle many
  // pressings/reissues, and we just need one full example.
  const releases = [...(rg.releases ?? [])].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const representative = releases.find((r) => r.status === "Official") ?? releases[0];

  const [releaseRes, artistRes] = await Promise.all([
    representative
      ? fetch(`https://musicbrainz.org/ws/2/release/${representative.id}?fmt=json&inc=recordings+artist-credits+labels+media`, {
          headers,
          next: { revalidate: 86400 },
        })
      : Promise.resolve(null),
    artistCredit
      ? fetch(`https://musicbrainz.org/ws/2/artist/${artistCredit.artist.id}?fmt=json&inc=url-rels+tags+genres`, {
          headers,
          next: { revalidate: 86400 },
        })
      : Promise.resolve(null),
  ]);

  let tracks: MusicBrainzTrack[] = [];
  let discCount = 0;
  let labels: { name: string; catalogNumber: string | null }[] = [];
  let barcode: string | null = null;
  let packaging: string | null = null;

  if (releaseRes?.ok) {
    const release: MbReleaseFull = await releaseRes.json();
    discCount = release.media?.length ?? 0;
    barcode = release.barcode ?? null;
    packaging = release.packaging ?? null;
    labels = (release["label-info"] ?? []).map((l) => ({ name: l.label?.name ?? "Unknown", catalogNumber: l["catalog-number"] ?? null }));
    tracks = (release.media ?? []).flatMap((medium) =>
      (medium.tracks ?? []).map((t) => ({
        position: t.position,
        number: t.number,
        title: t.title,
        durationMs: t.length ?? null,
        artist: t["artist-credit"]?.[0]?.name ?? null,
      }))
    );
  }

  let artist: MusicBrainzRichDetails["artist"] = null;
  if (artistRes?.ok) {
    const a: MbArtistFull = await artistRes.json();
    artist = {
      type: a.type ?? null,
      country: a.country ?? null,
      disambiguation: a.disambiguation || null,
      activeFrom: a["life-span"]?.begin ?? null,
      activeTo: a["life-span"]?.end ?? null,
      ended: !!a["life-span"]?.ended,
      tags: a.tags ?? [],
      genres: a.genres ?? [],
      externalLinks: mapMbRelations(a.relations),
    };
  }

  return {
    id: rg.id,
    title: rg.title,
    primaryType: rg["primary-type"] ?? null,
    secondaryTypes: rg["secondary-types"] ?? [],
    firstReleaseDate: rg["first-release-date"] ?? null,
    artistName: artistCredit?.name ?? null,
    artistId: artistCredit?.artist.id ?? null,
    tags: rg.tags ?? [],
    genres: rg.genres ?? [],
    rating: rg.rating?.value ?? null,
    ratingVotes: rg.rating?.["votes-count"] ?? 0,
    externalLinks: mapMbRelations(rg.relations),
    annotation: rg.annotation || null,
    coverUrl: `https://coverartarchive.org/release-group/${rg.id}/front-500`,
    otherReleases: releases.slice(0, 15).map((r) => ({ id: r.id, title: r.title, date: r.date ?? null, country: r.country ?? null, status: r.status ?? null })),
    tracks,
    discCount,
    labels,
    barcode,
    packaging,
    artist,
  };
}
