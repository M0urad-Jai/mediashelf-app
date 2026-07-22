"use client";

import { useState } from "react";
import { Check, ChevronDown, Circle, CheckCircle2 } from "lucide-react";
import { Section, Prose, PillRow, Fact, PersonRow, PosterRow, ExternalLinksRow, TrailerRow, InfoPanel, RelatedItemRef } from "./shared";
import type { AniListRichDetails } from "@/lib/providers/anilist";

const STATUS_LABELS: Record<string, string> = {
  FINISHED: "Finished", RELEASING: "Releasing", NOT_YET_RELEASED: "Not yet released", CANCELLED: "Cancelled", HIATUS: "Hiatus",
};

const ANILIST_TYPE_TO_MEDIA_TYPE = { ANIME: "ANIME", MANGA: "MANGA" } as const;

// AniList has no season/episode breakdown of its own (each "season" of an
// anime is normally just a separate AniList entry) — episode tracking here
// is flat, 1..episodes, stored under this one pseudo-season key so it can
// reuse the exact same episodeProgress shape TMDB shows use.
const FLAT_SEASON_KEY = "1";

// Fake season object to match TMDB SeasonRow interface
const SEASON_NAME = "Season 1";

export default function AniListSections({
  data,
  onOpenRelated,
  episodeProgress,
  onEpisodeProgressChange,
}: {
  data: AniListRichDetails;
  onOpenRelated: (ref: RelatedItemRef) => void;
  episodeProgress: Record<string, number[]>;
  onEpisodeProgressChange: (next: Record<string, number[]>, totalEpisodes: number | null) => void;
}) {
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

  const studioNames = data.studios.filter((s) => s.isMain).map((s) => s.name).join(", ") || data.studios.map((s) => s.name).join(", ");

  const watchedEpisodes = episodeProgress[FLAT_SEASON_KEY] ?? [];
  const totalEpisodes = !isManga ? data.episodes : null;
  // Only mark the last episode "Final" once AniList itself considers the
  // series finished — an ongoing anime's most-recently-released episode
  // isn't necessarily its last one.
  const isFinished = data.status === "FINISHED";

  function toggleEpisode(episodeNumber: number) {
    const watchedSet = new Set(watchedEpisodes);
    const next = watchedSet.has(episodeNumber)
      ? watchedEpisodes.filter((n) => n !== episodeNumber)
      : [...watchedEpisodes, episodeNumber].sort((a, b) => a - b);
    onEpisodeProgressChange({ ...episodeProgress, [FLAT_SEASON_KEY]: next }, totalEpisodes);
  }

  function toggleSeason() {
    const watchedSet = new Set(watchedEpisodes);
    const allWatched = totalEpisodes !== null && totalEpisodes > 0 && watchedEpisodes.length >= totalEpisodes;
    
    let next: number[];
    if (allWatched) {
      // Mark all unwatched
      next = [];
    } else {
      // Mark all watched
      next = Array.from({ length: totalEpisodes ?? 0 }, (_, i) => i + 1);
    }
    onEpisodeProgressChange({ ...episodeProgress, [FLAT_SEASON_KEY]: next }, totalEpisodes);
  }

  function relatedRef(title: string, coverUrl: string | null, anilistType: string, id: number): RelatedItemRef {
    return {
      externalSource: "ANILIST",
      externalId: String(id),
      type: ANILIST_TYPE_TO_MEDIA_TYPE[anilistType as "ANIME" | "MANGA"] ?? (isManga ? "MANGA" : "ANIME"),
      title,
      creator: null,
      year: null,
      genre: null,
      coverUrl,
      overview: null,
      externalUrl: null,
    };
  }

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
        <InfoPanel
          facts={facts}
          logoGroups={studioNames ? [{ label: "Studios", urls: [], fallbackText: studioNames }] : []}
        />
      </Section>

      {totalEpisodes != null && totalEpisodes > 0 && (
        <Section title="Episodes">
          <div className="flex flex-col gap-2">
            <AniListSeasonRow
              seasonName={SEASON_NAME}
              totalEpisodes={totalEpisodes}
              watchedEpisodes={watchedEpisodes}
              onToggleEpisode={toggleEpisode}
              onToggleSeason={toggleSeason}
              isFinished={isFinished}
            />
          </div>
        </Section>
      )}

      {data.characters.length > 0 && (
        <Section title="Characters & Voice Actors">
          <PersonRow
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
          <PersonRow people={data.staff.slice(0, 15).map((s) => ({ name: s.name, subtitle: s.role, imageUrl: s.imageUrl, href: s.siteUrl }))} />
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
              onClick: () => onOpenRelated(relatedRef(r.title, r.coverUrl, r.type, r.id)),
            }))}
          />
        </Section>
      )}

      {data.recommendations.length > 0 && (
        <Section title="Recommended">
          <PosterRow
            items={data.recommendations.map((r) => ({
              title: r.title,
              imageUrl: r.coverUrl,
              onClick: () => onOpenRelated(relatedRef(r.title, r.coverUrl, r.type, r.id)),
            }))}
          />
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

// New component matching TMDB's SeasonRow style
function AniListSeasonRow({
  seasonName,
  totalEpisodes,
  watchedEpisodes,
  onToggleEpisode,
  onToggleSeason,
  isFinished,
}: {
  seasonName: string;
  totalEpisodes: number;
  watchedEpisodes: number[];
  onToggleEpisode: (episodeNumber: number) => void;
  onToggleSeason: () => void;
  isFinished: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  const watchedSet = new Set(watchedEpisodes);
  const allWatched = totalEpisodes > 0 && watchedEpisodes.length >= totalEpisodes;
  const someWatched = watchedEpisodes.length > 0 && !allWatched;

  return (
    <div className="surface-card rounded-card overflow-hidden">
      <div className="w-full flex items-center gap-3 p-3.5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleSeason();
          }}
          title={allWatched ? "Mark season unwatched" : "Mark season watched"}
          className="shrink-0 text-ink-faint hover:text-accent-bright transition-colors duration-200"
        >
          {allWatched ? (
            <CheckCircle2 size={19} className="text-accent-bright" />
          ) : someWatched ? (
            <div className="w-[19px] h-[19px] rounded-full border-2 border-accent-bright flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-accent-bright" />
            </div>
          ) : (
            <Circle size={19} />
          )}
        </button>

        <button onClick={() => setExpanded(!expanded)} className="flex-1 flex items-center justify-between gap-3 text-left min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-sm font-medium text-ink truncate">{seasonName}</div>
              <div className="text-[11px] text-ink-faint">
                {watchedEpisodes.length}/{totalEpisodes} episodes watched
              </div>
            </div>
          </div>
          <ChevronDown size={16} className={`text-ink-faint shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>
      {expanded && (
        <div className="border-t border-base-border p-3.5 flex flex-col gap-3">
          <div className="grid grid-cols-8 sm:grid-cols-10 gap-1.5">
            {Array.from({ length: totalEpisodes }, (_, i) => i + 1).map((ep) => {
              const watched = watchedSet.has(ep);
              const isFinalEpisode = isFinished && ep === totalEpisodes;
              return (
                <button
                  key={ep}
                  onClick={() => onToggleEpisode(ep)}
                  title={`Episode ${ep}${watched ? " — watched" : ""}${isFinalEpisode ? " (Final)" : ""}`}
                  className={`relative aspect-square rounded-md text-[11px] font-medium flex items-center justify-center transition-colors duration-150 ${
                    watched ? "bg-accent-bright text-white" : "bg-base-raised border border-base-border text-ink-faint hover:border-accent-dim"
                  } ${isFinalEpisode ? "ring-2 ring-danger/60" : ""}`}
                >
                  {watched ? <Check size={12} /> : ep}
                  {isFinalEpisode && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-danger text-white text-[7px] font-bold flex items-center justify-center leading-none">
                      F
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}