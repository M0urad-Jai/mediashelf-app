"use client";

import { Section, Prose, PillRow, Fact, InfoPanel, ImageStrip, TrailerRow, ExternalLinksRow } from "./shared";
import type { RawgRichDetails } from "@/lib/providers/rawg";

export default function GameSections({ data }: { data: RawgRichDetails }) {
  const facts: Fact[] = [
    { label: "Released", value: data.released },
    { label: "Rating", value: data.rating ? `${data.rating.toFixed(1)} / 5 (${data.ratingCount ?? 0} ratings)` : null },
    { label: "Metacritic", value: data.metacritic },
    { label: "ESRB", value: data.esrb },
    { label: "Playtime", value: data.playtimeHours ? `~${data.playtimeHours}h` : null },
    { label: "Platforms", value: data.platforms.join(", ") || null },
  ];

  const externalLinks = [
    ...data.stores.map((s) => ({ label: s.name, url: s.url })),
    ...(data.website ? [{ label: "Website", url: data.website }] : []),
  ];

  return (
    <>
      {data.description && (
        <Section title="Overview">
          <Prose>{data.description.slice(0, 1200)}</Prose>
        </Section>
      )}

      {data.genres.length > 0 && (
        <Section title="Genres">
          <PillRow items={data.genres} />
        </Section>
      )}

      <Section title="Details">
        <InfoPanel
          facts={facts}
          logoGroups={[
            { label: "Developers", urls: [], fallbackText: data.developers.join(", ") || null },
            { label: "Publishers", urls: [], fallbackText: data.publishers.join(", ") || null },
          ]}
        />
      </Section>

      {data.trailers.length > 0 && (
        <Section title="Trailers">
          <TrailerRow trailers={data.trailers.map((t) => ({ name: t.name, url: t.videoUrl, thumbnailUrl: t.thumbnailUrl }))} />
        </Section>
      )}

      {data.screenshots.length > 0 && (
        <Section title="Screenshots">
          <ImageStrip urls={data.screenshots} aspect="video" />
        </Section>
      )}

      {data.tags.length > 0 && (
        <Section title="Tags">
          <PillRow items={data.tags} />
        </Section>
      )}

      {externalLinks.length > 0 && (
        <Section title="Where to get it">
          <ExternalLinksRow links={externalLinks} />
        </Section>
      )}
    </>
  );
}
