"use client";

import { Section, Prose, PillRow, FactGrid, Fact, ExternalLinksRow, formatDuration } from "./shared";
import type { MusicBrainzRichDetails } from "@/lib/providers/musicbrainz";

export default function MusicBrainzSections({ data }: { data: MusicBrainzRichDetails }) {
  const facts: Fact[] = [
    { label: "Artist", value: data.artistName },
    { label: "Type", value: [data.primaryType, ...data.secondaryTypes].filter(Boolean).join(", ") || null },
    { label: "Released", value: data.firstReleaseDate },
    { label: "Discs", value: data.discCount || null },
    { label: "Tracks", value: data.tracks.length || null },
    { label: "Rating", value: data.rating ? `${data.rating.toFixed(1)} / 5 (${data.ratingVotes} votes)` : null },
    { label: "Barcode", value: data.barcode },
    { label: "Packaging", value: data.packaging },
  ];

  const artistFacts: Fact[] = data.artist
    ? [
        { label: "Type", value: data.artist.type },
        { label: "Country", value: data.artist.country },
        { label: "Active", value: data.artist.activeFrom ? `${data.artist.activeFrom} – ${data.artist.ended ? data.artist.activeTo || "?" : "present"}` : null },
        { label: "Disambiguation", value: data.artist.disambiguation },
      ]
    : [];

  const externalLinks = [
    ...data.externalLinks.map((l) => ({ label: linkLabel(l.type), url: l.url })),
    ...(data.artist?.externalLinks.map((l) => ({ label: `Artist: ${linkLabel(l.type)}`, url: l.url })) ?? []),
    { label: "MusicBrainz", url: `https://musicbrainz.org/release-group/${data.id}` },
  ];

  return (
    <>
      <Section title="Details">
        <FactGrid facts={facts} />
      </Section>

      {(data.genres.length > 0 || data.tags.length > 0) && (
        <Section title="Genres & Tags">
          <PillRow items={[...data.genres, ...data.tags].map((t) => t.name)} />
        </Section>
      )}

      {data.tracks.length > 0 && (
        <Section title={`Tracklist (${data.tracks.length})`}>
          <div className="flex flex-col">
            {data.tracks.map((t) => (
              <div key={`${t.position}-${t.number}`} className="flex items-center gap-3 py-1.5 border-b border-base-border/60 last:border-b-0">
                <span className="text-xs text-ink-faint w-6 text-right shrink-0">{t.number}</span>
                <span className="text-sm text-ink-soft flex-1 truncate">{t.title}</span>
                {t.artist && <span className="text-xs text-ink-faint shrink-0">{t.artist}</span>}
                <span className="text-xs text-ink-faint w-10 text-right shrink-0">{formatDuration(t.durationMs)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {data.labels.length > 0 && (
        <Section title="Labels">
          <p className="text-ink-soft text-sm">
            {data.labels.map((l) => (l.catalogNumber ? `${l.name} (${l.catalogNumber})` : l.name)).join(", ")}
          </p>
        </Section>
      )}

      {data.artist && (
        <Section title="Artist">
          <FactGrid facts={artistFacts} />
        </Section>
      )}

      {data.otherReleases.length > 1 && (
        <Section title={`Releases (${data.otherReleases.length})`}>
          <div className="flex flex-col gap-1">
            {data.otherReleases.map((r) => (
              <div key={r.id} className="text-sm text-ink-soft flex gap-2">
                <span className="truncate flex-1">{r.title}</span>
                <span className="text-xs text-ink-faint shrink-0">
                  {[r.date, r.country, r.status].filter(Boolean).join(" · ")}
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {data.annotation && (
        <Section title="Notes">
          <Prose>{data.annotation}</Prose>
        </Section>
      )}

      <Section title="External links">
        <ExternalLinksRow links={externalLinks} />
      </Section>
    </>
  );
}

function linkLabel(type: string): string {
  return type
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
