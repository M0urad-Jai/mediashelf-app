"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  Section, Prose, PillRow, FactGrid, Fact, PersonGrid, PosterRow, ImageStrip, LogoStrip,
  ExternalLinksRow, TrailerRow, formatMoney, formatRuntime,
} from "./shared";
import type { TmdbRichDetails, TmdbEpisode } from "@/lib/providers/tmdb";

export default function TmdbSections({ data, itemId }: { data: TmdbRichDetails; itemId: string }) {
  const certification = data.certification ? `${data.certification}${data.kind === "movie" ? "" : " (TV)"}` : null;

  const facts: Fact[] = [
    { label: "Original title", value: data.originalTitle !== data.title ? data.originalTitle : null },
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
  ];

  const crewFacts: Fact[] = [
    { label: "Director" + (data.directors.length > 1 ? "s" : ""), value: data.directors.map((d) => d.name).join(", ") || null },
    { label: "Writer" + (data.writers.length > 1 ? "s" : ""), value: data.writers.slice(0, 5).map((d) => d.name).join(", ") || null },
    { label: "Producer" + (data.producers.length > 1 ? "s" : ""), value: data.producers.slice(0, 5).map((d) => d.name).join(", ") || null },
    { label: "Creator" + (data.createdBy.length > 1 ? "s" : ""), value: data.createdBy.map((c) => c.name).join(", ") || null },
  ];

  const externalLinks = [
    data.externalIds.imdbUrl && { label: "IMDb", url: data.externalIds.imdbUrl },
    data.externalIds.wikidataUrl && { label: "Wikidata", url: data.externalIds.wikidataUrl },
    data.homepage && { label: "Homepage", url: data.homepage },
    data.externalIds.facebookUrl && { label: "Facebook", url: data.externalIds.facebookUrl },
    data.externalIds.instagramUrl && { label: "Instagram", url: data.externalIds.instagramUrl },
    data.externalIds.twitterUrl && { label: "Twitter/X", url: data.externalIds.twitterUrl },
  ].filter((l): l is { label: string; url: string } => !!l);

  const watch = [...data.watchProviders.stream, ...data.watchProviders.rentBuy].filter(
    (p, i, arr) => arr.findIndex((x) => x.name === p.name) === i
  );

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
        <FactGrid facts={facts} />
      </Section>

      {(crewFacts.some((f) => f.value) || data.cast.length > 0) && (
        <Section title="Cast & Crew">
          <div className="mb-4">
            <FactGrid facts={crewFacts} />
          </div>
          <PersonGrid
            people={data.cast.slice(0, 20).map((c) => ({ name: c.name, subtitle: c.character, imageUrl: c.profileUrl }))}
          />
        </Section>
      )}

      {data.collection && (
        <Section title="Part of a collection">
          <PosterRow items={[{ title: data.collection.name, imageUrl: data.collection.posterUrl }]} />
        </Section>
      )}

      {data.kind === "tv" && data.seasons.length > 0 && (
        <Section title={`Seasons (${data.seasons.length})`}>
          <div className="flex flex-col gap-2">
            {data.seasons.map((s) => (
              <SeasonRow key={s.seasonNumber} itemId={itemId} season={s} />
            ))}
          </div>
        </Section>
      )}

      {data.networks.length > 0 && (
        <Section title="Networks">
          <LogoStrip urls={data.networks.map((n) => n.logoUrl).filter((u): u is string => !!u)} />
        </Section>
      )}

      {data.productionCompanies.length > 0 && (
        <Section title="Production companies">
          {data.productionCompanies.some((c) => c.logoUrl) ? (
            <LogoStrip urls={data.productionCompanies.map((c) => c.logoUrl).filter((u): u is string => !!u)} />
          ) : (
            <p className="text-ink-soft text-sm">{data.productionCompanies.map((c) => c.name).join(", ")}</p>
          )}
        </Section>
      )}

      {watch.length > 0 && (
        <Section title="Where to watch">
          <div className="flex items-center gap-2 flex-wrap">
            {watch.map((p) => (
              <div key={p.name} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-base-raised border border-base-border" title={p.name}>
                {p.logoUrl && (
                  <div className="w-5 h-5 rounded overflow-hidden relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.logoUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                )}
                <span className="text-xs text-ink-soft">{p.name}</span>
              </div>
            ))}
            {data.watchProviders.link && (
              <a href={data.watchProviders.link} target="_blank" rel="noreferrer" className="text-[11px] text-ink-faint hover:text-accent-bright ml-1">
                via JustWatch
              </a>
            )}
          </div>
        </Section>
      )}

      {data.trailers.length > 0 && (
        <Section title="Trailers">
          <TrailerRow trailers={data.trailers.map((t) => ({ name: t.name, url: t.url }))} />
        </Section>
      )}

      {data.backdrops.length > 0 && (
        <Section title="Backdrops">
          <ImageStrip urls={data.backdrops.map((i) => i.url)} aspect="video" />
        </Section>
      )}

      {data.posters.length > 1 && (
        <Section title="Posters">
          <ImageStrip urls={data.posters.map((i) => i.url)} aspect="portrait" />
        </Section>
      )}

      {data.logos.length > 0 && (
        <Section title="Logos">
          <LogoStrip urls={data.logos.map((i) => i.url)} />
        </Section>
      )}

      {data.keywords.length > 0 && (
        <Section title="Keywords">
          <PillRow items={data.keywords.map((k) => k.name)} />
        </Section>
      )}

      {data.recommendations.length > 0 && (
        <Section title="Recommended">
          <PosterRow
            items={data.recommendations.map((r) => ({ title: r.title, subtitle: r.year ? String(r.year) : null, imageUrl: r.posterUrl }))}
          />
        </Section>
      )}

      {data.similar.length > 0 && (
        <Section title="Similar titles">
          <PosterRow items={data.similar.map((r) => ({ title: r.title, subtitle: r.year ? String(r.year) : null, imageUrl: r.posterUrl }))} />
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

function SeasonRow({ itemId, season }: { itemId: string; season: TmdbRichDetails["seasons"][number] }) {
  const [expanded, setExpanded] = useState(false);
  const [episodes, setEpisodes] = useState<TmdbEpisode[] | null>(null);
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="surface-card rounded-card overflow-hidden">
      <button onClick={toggle} className="w-full flex items-center justify-between p-3.5 text-left">
        <div className="flex items-center gap-3 min-w-0">
          {season.posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={season.posterUrl} alt="" className="w-9 rounded object-cover shrink-0" style={{ height: "3.25rem" }} />
          )}
          <div className="min-w-0">
            <div className="text-sm font-medium text-ink truncate">{season.name}</div>
            <div className="text-[11px] text-ink-faint">
              {season.episodeCount} episodes{season.airDate ? ` · ${season.airDate.slice(0, 4)}` : ""}
            </div>
          </div>
        </div>
        <ChevronDown size={16} className={`text-ink-faint shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
      </button>
      {expanded && (
        <div className="border-t border-base-border p-3.5 flex flex-col gap-3">
          {season.overview && <p className="text-xs text-ink-faint leading-relaxed">{season.overview}</p>}
          {loading && <p className="text-xs text-ink-faint">Loading episodes…</p>}
          {episodes?.map((ep) => (
            <div key={ep.episodeNumber} className="flex gap-3">
              <div className="w-24 aspect-video rounded bg-base-raised border border-base-border overflow-hidden shrink-0 relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {ep.stillUrl && <img src={ep.stillUrl} alt="" className="w-full h-full object-cover" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-ink">
                  {ep.episodeNumber}. {ep.name}
                </div>
                <div className="text-[10px] text-ink-faint mb-1">
                  {[ep.airDate, formatRuntime(ep.runtimeMinutes), ep.voteAverage ? `★ ${ep.voteAverage.toFixed(1)}` : null].filter(Boolean).join(" · ")}
                </div>
                {ep.overview && <p className="text-[11px] text-ink-faint leading-relaxed line-clamp-2">{ep.overview}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
