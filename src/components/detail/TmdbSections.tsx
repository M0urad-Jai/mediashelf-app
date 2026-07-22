"use client";

import { useState } from "react";
import { ChevronDown, Check, Circle, CheckCircle2 } from "lucide-react";
import type { MediaType } from "@prisma/client";
import {
  Section, Prose, PillRow, FactGrid, Fact, PersonRow, PosterRow, ImageStrip,
  ExternalLinksRow, TrailerRow, InfoPanel, formatMoney, formatRuntime, RelatedItemRef,
} from "./shared";
import type { TmdbRichDetails, TmdbEpisode } from "@/lib/providers/tmdb";
import type { AnimeSupplement } from "@/lib/providers/anilist";

const ANILIST_STATUS_LABELS: Record<string, string> = {
  FINISHED: "Finished", RELEASING: "Releasing", NOT_YET_RELEASED: "Not yet released", CANCELLED: "Cancelled", HIATUS: "Hiatus",
};

export default function TmdbSections({
  data,
  itemId,
  itemType,
  onOpenRelated,
  episodeProgress,
  onEpisodeProgressChange,
}: {
  data: TmdbRichDetails & { animeSupplement?: AnimeSupplement | null };
  itemId: string;
  // The actual MediaItem.type of the item being viewed ("MOVIE" | "SHOW" |
  // "ANIME") — TMDB itself only distinguishes "movie"/"tv" (data.kind), so
  // this is what lets recommendations/similar titles preserve ANIME rather
  // than falling back to SHOW just because TMDB fetches anime via its tv
  // endpoint. Recommendations are assumed to be the same media type as the
  // title they came from (TMDB has no separate "anime" content type to
  // tell us otherwise).
  itemType: MediaType;
  onOpenRelated: (ref: RelatedItemRef) => void;
  episodeProgress: Record<string, number[]>;
  onEpisodeProgressChange: (next: Record<string, number[]>, totalEpisodes: number | null) => void;
}) {
  // Present only for anime items — TMDB is the primary source for
  // everything else on this page (seasons/episodes/images/tracking), this
  // is purely a secondary enrichment layer for fields TMDB doesn't carry.
  const anime = data.animeSupplement ?? null;

  const certification = data.certification ? `${data.certification}${data.kind === "movie" ? "" : " (TV)"}` : null;

  const infoFacts: Fact[] = [
    { label: "Status", value: data.status },
    { label: "Original language", value: data.originalLanguage?.toUpperCase() },
    { label: "Runtime", value: formatRuntime(data.runtimeMinutes) },
    { label: "Certification", value: certification },
    { label: "Budget", value: formatMoney(data.budget) },
    { label: "Revenue", value: formatMoney(data.revenue) },
    { label: "Rating", value: data.voteAverage ? `${data.voteAverage.toFixed(1)} / 10 (${(data.voteCount ?? 0).toLocaleString()} votes)` : null },
    { label: "Popularity", value: data.popularity ? data.popularity.toFixed(1) : null },
    { label: "In production", value: data.inProduction != null ? (data.inProduction ? "Yes" : "No") : null },
    { label: "Seasons", value: data.numberOfSeasons },
    { label: "Episodes", value: data.numberOfEpisodes },
    { label: "Spoken languages", value: data.spokenLanguages.map((l) => l.name).join(", ") || null },
    { label: "Countries", value: data.productionCountries.map((c) => c.name).join(", ") || null },
    // Anime-only facts, folded into the same Details panel as everything
    // else (rather than a separate "Anime Details" card) — filled in from
    // the secondary AniList lookup when present, no-ops otherwise since
    // FactGrid drops any fact whose value is null.
    { label: "Format", value: anime?.format?.replace(/_/g, " ") },
    { label: "Source material", value: anime?.source?.replace(/_/g, " ") },
    { label: "Airing status (AniList)", value: anime ? ANILIST_STATUS_LABELS[anime.status ?? ""] ?? anime.status : null },
    { label: "Anime season", value: anime && anime.season && anime.seasonYear ? `${anime.season} ${anime.seasonYear}` : null },
  ];

  const crewFacts: Fact[] = [
    { label: "Director" + (data.directors.length > 1 ? "s" : ""), value: data.directors.map((d) => d.name).join(", ") || null },
    { label: "Writer" + (data.writers.length > 1 ? "s" : ""), value: data.writers.slice(0, 5).map((d) => d.name).join(", ") || null },
    { label: "Producer" + (data.producers.length > 1 ? "s" : ""), value: data.producers.slice(0, 5).map((d) => d.name).join(", ") || null },
    { label: "Creator" + (data.createdBy.length > 1 ? "s" : ""), value: data.createdBy.map((c) => c.name).join(", ") || null },
  ];

  const studioNames = anime
    ? anime.studios.filter((s) => s.isMain).map((s) => s.name).join(", ") || anime.studios.map((s) => s.name).join(", ")
    : "";

  const externalLinks = [
    data.externalIds.imdbUrl && { label: "IMDb", url: data.externalIds.imdbUrl },
    data.externalIds.wikidataUrl && { label: "Wikidata", url: data.externalIds.wikidataUrl },
    data.homepage && { label: "Homepage", url: data.homepage },
    data.externalIds.facebookUrl && { label: "Facebook", url: data.externalIds.facebookUrl },
    data.externalIds.instagramUrl && { label: "Instagram", url: data.externalIds.instagramUrl },
    data.externalIds.twitterUrl && { label: "Twitter/X", url: data.externalIds.twitterUrl },
    anime && { label: "AniList", url: anime.siteUrl },
  ].filter((l): l is { label: string; url: string } => !!l);

  const watch = [...data.watchProviders.stream, ...data.watchProviders.rentBuy].filter(
    (p, i, arr) => arr.findIndex((x) => x.name === p.name) === i
  );

  function relatedRef(r: TmdbRichDetails["recommendations"][number]): RelatedItemRef {
    return {
      externalSource: "TMDB",
      externalId: String(r.id),
      // Preserve the current item's actual media type — a recommendation
      // or similar title surfaced from an anime's page is itself treated
      // as anime, not a generic show, even though TMDB fetches both via
      // its "tv" endpoint (data.kind can only tell movie from tv).
      type: itemType,
      title: r.title,
      creator: null,
      year: r.year,
      genre: null,
      coverUrl: r.posterUrl,
      overview: null,
      externalUrl: `https://www.themoviedb.org/${data.kind}/${r.id}`,
    };
  }

  // Total episode count across all seasons — known up front from the
  // season summaries TMDB already gives us, no per-season fetch needed
  // just to show "Overall — X/Y watched".
  const totalEpisodesKnown = data.seasons.reduce((sum, s) => sum + s.episodeCount, 0) || null;
  const totalWatched = Object.values(episodeProgress).reduce((sum, arr) => sum + arr.length, 0);

  // The show/anime's last season (by number) that actually has episodes —
  // used so only that season's last episode gets the "Final" badge.
  const lastSeasonNumber = data.seasons.length
    ? Math.max(...data.seasons.filter((s) => s.episodeCount > 0).map((s) => s.seasonNumber))
    : null;

  function toggleEpisode(seasonNumber: number, episodeNumber: number) {
    const key = String(seasonNumber);
    const current = episodeProgress[key] ?? [];
    const watched = current.includes(episodeNumber)
      ? current.filter((n) => n !== episodeNumber)
      : [...current, episodeNumber].sort((a, b) => a - b);
    onEpisodeProgressChange({ ...episodeProgress, [key]: watched }, totalEpisodesKnown);
  }

  function toggleSeason(seasonNumber: number, episodeCount: number) {
    const key = String(seasonNumber);
    const current = episodeProgress[key] ?? [];
    const allWatched = current.length >= episodeCount && episodeCount > 0;
    const next = allWatched ? [] : Array.from({ length: episodeCount }, (_, i) => i + 1);
    onEpisodeProgressChange({ ...episodeProgress, [key]: next }, totalEpisodesKnown);
  }

  return (
    <>
      {data.tagline && <p className="text-ink-faint italic text-sm mb-4 -mt-2">&ldquo;{data.tagline}&rdquo;</p>}

      {data.overview && (
        <Section title="Overview">
          <Prose>{data.overview}</Prose>
        </Section>
      )}

      {data.genres.length > 0 && (
        <Section title="Genres">
          <PillRow items={data.genres.map((g) => g.name)} />
        </Section>
      )}

      <Section title="Details">
        <InfoPanel
          facts={infoFacts}
          watch={watch}
          watchLink={data.watchProviders.link}
          logoGroups={[
            { label: "Networks", urls: data.networks.map((n) => n.logoUrl).filter((u): u is string => !!u) },
            {
              label: "Production companies",
              urls: data.productionCompanies.map((c) => c.logoUrl).filter((u): u is string => !!u),
              fallbackText: data.productionCompanies.some((c) => c.logoUrl) ? null : data.productionCompanies.map((c) => c.name).join(", ") || null,
            },
            // Anime studios (AniList supplement) — folded into the same
            // Details panel rather than a separate "Anime Details" card.
            ...(studioNames ? [{ label: "Studios", urls: [] as string[], fallbackText: studioNames }] : []),
          ]}
        />
      </Section>

      {(crewFacts.some((f) => f.value) || data.cast.length > 0) && (
        <Section title="Cast & Crew">
          {crewFacts.some((f) => f.value) && (
            <div className="mb-4">
              <FactGrid facts={crewFacts} />
            </div>
          )}
          <PersonRow
            people={data.cast.slice(0, 20).map((c) => ({
              name: c.name,
              subtitle: c.character,
              imageUrl: c.profileUrl,
              href: `/person/${c.id}`,
            }))}
          />
        </Section>
      )}

      {data.collection && (
        <Section title="Part of a collection">
          <PosterRow items={[{ title: data.collection.name, imageUrl: data.collection.posterUrl, href: `/collection/${data.collection.id}` }]} />
        </Section>
      )}

      {data.kind === "tv" && data.seasons.length > 0 && (
        <Section title={`Seasons (${data.seasons.length})`}>
          {totalEpisodesKnown != null && (
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-ink-faint">
                Overall — {totalWatched}/{totalEpisodesKnown} episodes watched
              </span>
              <div className="h-1.5 w-32 bg-base-raised rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent progress-fill"
                  style={{ width: `${totalEpisodesKnown ? Math.min(100, (totalWatched / totalEpisodesKnown) * 100) : 0}%` }}
                />
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            {data.seasons.map((s) => (
              <SeasonRow
                key={s.seasonNumber}
                itemId={itemId}
                season={s}
                isFinalSeason={s.seasonNumber === lastSeasonNumber}
                watchedEpisodes={episodeProgress[String(s.seasonNumber)] ?? []}
                onToggleEpisode={(epNum) => toggleEpisode(s.seasonNumber, epNum)}
                onToggleSeason={() => toggleSeason(s.seasonNumber, s.episodeCount)}
              />
            ))}
          </div>
        </Section>
      )}

      {data.trailers.length > 0 && (
        <Section title="Trailers">
          <TrailerRow trailers={data.trailers.map((t) => ({ name: t.name, url: t.url, thumbnailUrl: t.thumbnailUrl }))} />
        </Section>
      )}

      {data.keywords.length > 0 && (
        <Section title="Keywords">
          <PillRow items={data.keywords.map((k) => k.name)} />
        </Section>
      )}

      {anime && anime.tags.length > 0 && (
        <Section title="Tags">
          <PillRow items={anime.tags.filter((t) => !t.isSpoiler).map((t) => t.name)} />
        </Section>
      )}

      {data.recommendations.length > 0 && (
        <Section title="Recommended">
          <PosterRow
            items={data.recommendations.map((r) => ({
              title: r.title,
              subtitle: r.year ? String(r.year) : null,
              imageUrl: r.posterUrl,
              onClick: () => onOpenRelated(relatedRef(r)),
            }))}
          />
        </Section>
      )}

      {data.similar.length > 0 && (
        <Section title="Similar titles">
          <PosterRow
            items={data.similar.map((r) => ({
              title: r.title,
              subtitle: r.year ? String(r.year) : null,
              imageUrl: r.posterUrl,
              onClick: () => onOpenRelated(relatedRef(r)),
            }))}
          />
        </Section>
      )}

      {externalLinks.length > 0 && (
        <Section title="External links">
          <ExternalLinksRow links={externalLinks} />
        </Section>
      )}
    </>
  );
}

function SeasonRow({
  itemId,
  season,
  isFinalSeason,
  watchedEpisodes,
  onToggleEpisode,
  onToggleSeason,
}: {
  itemId: string;
  season: TmdbRichDetails["seasons"][number];
  isFinalSeason: boolean;
  watchedEpisodes: number[];
  onToggleEpisode: (episodeNumber: number) => void;
  onToggleSeason: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [episodes, setEpisodes] = useState<TmdbEpisode[] | null>(null);
  const [loading, setLoading] = useState(false);

  const watchedSet = new Set(watchedEpisodes);
  const allWatched = season.episodeCount > 0 && watchedEpisodes.length >= season.episodeCount;
  const someWatched = watchedEpisodes.length > 0 && !allWatched;

  async function toggle() {
    const next = !expanded;
    setExpanded(next);
    if (next && episodes === null) {
      setLoading(true);
      const res = await fetch(`/api/items/${itemId}/season/${season.seasonNumber}`);
      const d = await res.json();
      setEpisodes(d.episodes || []);
      setLoading(false);
    }
  }

  // Highest episode number in the loaded list — the last episode of the
  // show's last season gets the "Final" badge once its episodes load.
  const lastEpisodeNumber =
    episodes && episodes.length ? Math.max(...episodes.map((e) => e.episodeNumber)) : null;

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

        <button onClick={toggle} className="flex-1 flex items-center justify-between gap-3 text-left min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            {season.posterUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={season.posterUrl} alt="" className="w-9 rounded object-cover shrink-0" style={{ height: "3.25rem" }} />
            )}
            <div className="min-w-0">
              <div className="text-sm font-medium text-ink truncate flex items-center gap-1.5">
                <span className="truncate">{season.name}</span>
                {isFinalSeason && (
                  <span className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wide uppercase bg-danger/15 text-danger">
                    Final Season
                  </span>
                )}
              </div>
              <div className="text-[11px] text-ink-faint">
                {watchedEpisodes.length}/{season.episodeCount} episodes watched
                {season.airDate ? ` · ${season.airDate.slice(0, 4)}` : ""}
              </div>
            </div>
          </div>
          <ChevronDown size={16} className={`text-ink-faint shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
        </button>
      </div>
      {expanded && (
        <div className="border-t border-base-border p-3.5 flex flex-col gap-3">
          {season.overview && <p className="text-xs text-ink-faint leading-relaxed">{season.overview}</p>}
          {loading && <p className="text-xs text-ink-faint">Loading episodes…</p>}
          {episodes?.map((ep) => {
            const watched = watchedSet.has(ep.episodeNumber);
            const isFinalEpisode = isFinalSeason && lastEpisodeNumber != null && ep.episodeNumber === lastEpisodeNumber;
            return (
              <div key={ep.episodeNumber} className="flex gap-3">
                <button
                  onClick={() => onToggleEpisode(ep.episodeNumber)}
                  className="shrink-0 mt-0.5 text-ink-faint hover:text-accent-bright transition-colors duration-200"
                  title={watched ? "Mark unwatched" : "Mark watched"}
                >
                  {watched ? (
                    <div className="w-[17px] h-[17px] rounded-md bg-accent-bright flex items-center justify-center">
                      <Check size={12} className="text-white" />
                    </div>
                  ) : (
                    <div className="w-[17px] h-[17px] rounded-md border-2 border-base-border" />
                  )}
                </button>
                <div className="w-24 aspect-video rounded bg-base-raised border border-base-border overflow-hidden shrink-0 relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {ep.stillUrl && <img src={ep.stillUrl} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="min-w-0">
                  <div className={`text-xs font-medium flex items-center gap-1.5 ${watched ? "text-ink-faint line-through" : "text-ink"}`}>
                    <span>{ep.episodeNumber}. {ep.name}</span>
                    {isFinalEpisode && (
                      <span className="shrink-0 no-underline px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wide uppercase bg-danger/15 text-danger">
                        Final
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-ink-faint mb-1">
                    {[ep.airDate, formatRuntime(ep.runtimeMinutes), ep.voteAverage ? `★ ${ep.voteAverage.toFixed(1)}` : null].filter(Boolean).join(" · ")}
                  </div>
                  {ep.overview && <p className="text-[11px] text-ink-faint leading-relaxed line-clamp-2">{ep.overview}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
