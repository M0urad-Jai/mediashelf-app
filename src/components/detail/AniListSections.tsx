"use client";

import { Section, Prose, PillRow, FactGrid, Fact, PersonGrid, PosterRow, ExternalLinksRow, TrailerRow } from "./shared";
import type { AniListRichDetails } from "@/lib/providers/anilist";

const STATUS_LABELS: Record<string, string> = {
  FINISHED: "Finished", RELEASING: "Releasing", NOT_YET_RELEASED: "Not yet released", CANCELLED: "Cancelled", HIATUS: "Hiatus",
};

export default function AniListSections({ data }: { data: AniListRichDetails }) {
  const isManga = data.chapters != null || data.volumes != null;

  const facts: Fact[] = [
    { label: "Native title", value: data.titleNative },
    { label: "Format", value: data.format?.replace(/_/g, " ") },
    { label: "Status", value: STATUS_LABELS[data.status ?? ""] ?? data.status },
    { label: "Start date", value: data.startDate },
    { label: "End date", value: data.endDate },
    { label: "Season", value: data.season && data.seasonYear ? `${data.season} ${data.seasonYear}` : null },
    isManga ? { label: "Chapters", value: data.chapters } : { label: "Episodes", value: data.episodes },
    isManga ? { label: "Volumes", value: data.volumes } : { label: "Episode length", value: data.durationMinutes ? `${data.durationMinutes}m` : null },
    { label: "Source", value: data.source?.replace(/_/g, " ") },
    { label: "Country of origin", value: data.countryOfOrigin },
    { label: "Average score", value: data.averageScore ? `${data.averageScore}/100` : null },
    { label: "Mean score", value: data.meanScore ? `${data.meanScore}/100` : null },
    { label: "Popularity", value: data.popularity?.toLocaleString() },
    { label: "Favourites", value: data.favourites?.toLocaleString() },
  ];

  if (data.nextAiringEpisode) {
    const airsAt = new Date(data.nextAiringEpisode.airingAt * 1000);
    facts.unshift({ label: "Next episode", value: `Ep ${data.nextAiringEpisode.episode} · ${airsAt.toLocaleDateString()}` });
  }

  const externalLinks = [
    ...data.externalLinks.map((l) => ({ label: l.site, url: l.url })),
    { label: "AniList", url: data.siteUrl },
  ];

  return (
    <>
      {data.synonyms.length > 0 && <p className="text-ink-faint text-sm mb-4 -mt-2">{data.synonyms.join(" · ")}</p>}

      {data.description && (
        <Section title="Synopsis">
          <Prose>{data.description}</Prose>
        </Section>
      )}

      {data.genres.length > 0 && (
        <Section title="Genres">
          <PillRow items={data.genres} />
        </Section>
      )}

      <Section title="Details">
        <FactGrid facts={facts} />
      </Section>

      {data.studios.length > 0 && (
        <Section title="Studios">
          <p className="text-ink-soft text-sm">
            {data.studios
              .filter((s) => s.isMain)
              .map((s) => s.name)
              .join(", ") || data.studios.map((s) => s.name).join(", ")}
          </p>
        </Section>
      )}

      {data.characters.length > 0 && (
        <Section title="Characters & Voice Actors">
          <PersonGrid
            people={data.characters.slice(0, 20).map((c) => ({
              name: c.name,
              subtitle: c.voiceActors[0]?.name ?? c.role,
              imageUrl: c.imageUrl,
              href: c.siteUrl,
            }))}
          />
        </Section>
      )}

      {data.staff.length > 0 && (
        <Section title="Staff">
          <PersonGrid people={data.staff.slice(0, 15).map((s) => ({ name: s.name, subtitle: s.role, imageUrl: s.imageUrl, href: s.siteUrl }))} />
        </Section>
      )}

      {data.trailerUrl && (
        <Section title="Trailer">
          <TrailerRow trailers={[{ name: "Trailer", url: data.trailerUrl }]} />
        </Section>
      )}

      {data.streamingEpisodes.length > 0 && (
        <Section title="Streaming episodes">
          <div className="flex flex-col gap-1.5">
            {data.streamingEpisodes.slice(0, 12).map((ep) => (
              <a
                key={ep.url}
                href={ep.url}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-ink-soft hover:text-accent-bright truncate block"
              >
                {ep.title} <span className="text-ink-faint text-xs">— {ep.site}</span>
              </a>
            ))}
          </div>
        </Section>
      )}

      {data.relations.length > 0 && (
        <Section title="Relations">
          <PosterRow
            items={data.relations.map((r) => ({
              title: r.title,
              subtitle: r.relationType.replace(/_/g, " "),
              imageUrl: r.coverUrl,
              href: r.siteUrl,
            }))}
          />
        </Section>
      )}

      {data.recommendations.length > 0 && (
        <Section title="Recommended">
          <PosterRow items={data.recommendations.map((r) => ({ title: r.title, imageUrl: r.coverUrl, href: r.siteUrl }))} />
        </Section>
      )}

      {data.rankings.length > 0 && (
        <Section title="Rankings">
          <ul className="flex flex-col gap-1">
            {data.rankings.slice(0, 6).map((r, i) => (
              <li key={i} className="text-sm text-ink-soft">
                #{r.rank} {r.type.replace(/_/g, " ").toLowerCase()}
                {r.allTime ? " (all time)" : r.year ? ` (${r.season ? `${r.season} ` : ""}${r.year})` : ""}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {data.tags.length > 0 && (
        <Section title="Tags">
          <PillRow items={data.tags.filter((t) => !t.isSpoiler).map((t) => t.name)} />
        </Section>
      )}

      <Section title="External links">
        <ExternalLinksRow links={externalLinks} />
      </Section>
    </>
  );
}
