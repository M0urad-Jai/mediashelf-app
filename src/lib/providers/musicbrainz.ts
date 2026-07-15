import { ExternalResult } from "./types";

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

export async function searchAlbums(query: string): Promise<ExternalResult[]> {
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
