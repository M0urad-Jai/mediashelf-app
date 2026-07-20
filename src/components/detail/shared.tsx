"use client";

import Image, { ImageProps } from "next/image";
import Link from "next/link";
import { ExternalLink, Play } from "lucide-react";
import type { MediaType } from "@prisma/client";
import type { ExternalResult } from "@/lib/providers/types";

// A recommended/similar/related title is just provider metadata — it may
// or may not already exist in the user's library. Clicking one hands this
// shape to /api/items/find-or-create, which returns whichever item (new
// or existing) the caller should navigate to.
export type RelatedItemRef = ExternalResult & { type: MediaType };

// PersonCard/PosterCard hrefs are a mix of in-app routes (/person/123,
// /collection/456) and external provider pages (imdb.com, anilist.co) —
// this tells the two apart so internal ones get real client-side
// navigation via next/link instead of a full-reload new tab.
function isInternalHref(href: string): boolean {
  return href.startsWith("/");
}

// Shared building blocks for the provider-specific "rich details"
// sections on the item detail page (src/components/detail/*Sections.tsx).
// Kept deliberately plain — these render whatever a section hands them,
// with no provider-specific knowledge — so the same primitives work for
// TMDB, AniList, Open Library, and MusicBrainz alike.
//
// Anything that can have "many" entries (cast, crew, companies, images,
// videos, related titles...) renders as a horizontally scrolling row
// rather than a grid — keeps the page from turning into an endless
// vertical scroll no matter how much a given title has attached to it.

export function Section({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`mb-8 ${className}`}>
      <h2 className="text-[11px] font-semibold tracking-wider text-ink-faint mb-3 uppercase">{title}</h2>
      {children}
    </div>
  );
}

export function Prose({ children }: { children: React.ReactNode }) {
  return <p className="text-ink-soft text-[13.5px] leading-relaxed whitespace-pre-line">{children}</p>;
}

export function PillRow({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((g) => (
        <span key={g} className="text-xs px-2.5 py-1 rounded-full bg-base-raised text-ink-soft border border-base-border">
          {g}
        </span>
      ))}
    </div>
  );
}

export type Fact = { label: string; value: React.ReactNode };

export function FactGrid({ facts, columns = 3 }: { facts: Fact[]; columns?: 2 | 3 }) {
  const shown = facts.filter((f) => f.value !== null && f.value !== undefined && f.value !== "");
  if (!shown.length) return null;
  const colClass = columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3";
  return (
    <div className={`grid grid-cols-2 ${colClass} gap-x-6 gap-y-3.5`}>
      {shown.map((f) => (
        <div key={f.label} className="min-w-0">
          <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-0.5">{f.label}</div>
          <div className="text-sm text-ink-soft truncate">{f.value}</div>
        </div>
      ))}
    </div>
  );
}

function SafeImg(props: ImageProps) {
  // Cover/profile/still art from these APIs occasionally 404s (deleted
  // assets, cover art that was never uploaded, etc.) — hide the broken
  // image rather than showing the browser's broken-image icon.
  return (
    <Image
      {...props}
      onError={(e) => {
        (e.currentTarget.parentElement as HTMLElement | null)?.style.setProperty("display", "none");
      }}
    />
  );
}

// A horizontally scrolling strip is the one layout reused everywhere in
// this file — cast, companies, images, related titles, etc. — so it's
// factored out once and every *Row component below just supplies items.
function ScrollRow({ children }: { children: React.ReactNode }) {
  return <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 snap-x snap-proximity">{children}</div>;
}

export type PersonCardData = { name: string; subtitle?: string | null; imageUrl?: string | null; href?: string | null };

export function PersonRow({ people }: { people: PersonCardData[] }) {
  if (!people.length) return null;
  return (
    <ScrollRow>
      {people.map((p, i) => (
        <PersonCard key={`${p.name}-${i}`} {...p} />
      ))}
    </ScrollRow>
  );
}

function PersonCard({ name, subtitle, imageUrl, href }: PersonCardData) {
  const clickable = !!href;
  const inner = (
    <div className={`flex flex-col gap-1.5 w-[92px] shrink-0 snap-start ${clickable ? "group" : ""}`}>
      <div className="relative aspect-square w-full rounded-full overflow-hidden bg-base-raised border border-base-border">
        {imageUrl && (
          <SafeImg
            src={imageUrl}
            alt=""
            fill
            sizes="92px"
            className={`object-cover ${clickable ? "transition-transform duration-200 group-hover:scale-110" : ""}`}
          />
        )}
      </div>
      <div className="min-w-0 text-center">
        <div className={`text-xs font-medium truncate ${clickable ? "text-ink group-hover:text-accent-bright transition-colors duration-200" : "text-ink"}`}>
          {name}
        </div>
        {subtitle && <div className="text-[11px] text-ink-faint truncate">{subtitle}</div>}
      </div>
    </div>
  );
  if (!href) return inner;
  if (isInternalHref(href)) {
    return (
      <Link href={href} className="hover:opacity-80 transition-opacity duration-200">
        {inner}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" className="hover:opacity-80 transition-opacity duration-200">
      {inner}
    </a>
  );
}

export type PosterCardData = {
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  href?: string | null;
  onClick?: () => void;
};

export function PosterRow({ items }: { items: PosterCardData[] }) {
  if (!items.length) return null;
  return (
    <ScrollRow>
      {items.map((it, i) => (
        <PosterCard key={`${it.title}-${i}`} {...it} />
      ))}
    </ScrollRow>
  );
}

function PosterCard({ title, subtitle, imageUrl, href, onClick }: PosterCardData) {
  const clickable = !!href || !!onClick;
  const inner = (
    <div className={`flex flex-col gap-1.5 w-[112px] shrink-0 snap-start ${clickable ? "group" : ""}`}>
      <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-base-raised border border-base-border">
        {imageUrl && (
          <SafeImg
            src={imageUrl}
            alt=""
            fill
            sizes="112px"
            className={`object-cover ${clickable ? "transition-transform duration-200 group-hover:scale-105" : ""}`}
          />
        )}
      </div>
      <div className="text-xs font-medium text-ink truncate">{title}</div>
      {subtitle && <div className="text-[11px] text-ink-faint truncate">{subtitle}</div>}
    </div>
  );
  if (onClick) {
    return (
      <button onClick={onClick} className="text-left hover:opacity-90 transition-opacity duration-200">
        {inner}
      </button>
    );
  }
  if (href && isInternalHref(href)) {
    return (
      <Link href={href} className="hover:opacity-90 transition-opacity duration-200">
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="hover:opacity-90 transition-opacity duration-200">
        {inner}
      </a>
    );
  }
  return inner;
}

export function ImageStrip({ urls, aspect = "video" }: { urls: string[]; aspect?: "video" | "portrait" }) {
  if (!urls.length) return null;
  const aspectClass = aspect === "video" ? "aspect-video" : "aspect-[2/3]";
  const widthClass = aspect === "video" ? "w-[220px]" : "w-[112px]";
  return (
    <ScrollRow>
      {urls.map((url, i) => (
        <div key={i} className={`relative ${aspectClass} ${widthClass} shrink-0 snap-start rounded-lg overflow-hidden bg-base-raised border border-base-border`}>
          <SafeImg src={url} alt="" fill sizes="220px" className="object-cover" />
        </div>
      ))}
    </ScrollRow>
  );
}

export function LogoRow({ urls }: { urls: string[] }) {
  if (!urls.length) return null;
  return (
    <ScrollRow>
      {urls.map((url, i) => (
        <div key={i} className="relative h-11 w-28 shrink-0 snap-start rounded-lg bg-white/5 border border-base-border p-2">
          <SafeImg src={url} alt="" fill sizes="112px" className="object-contain" />
        </div>
      ))}
    </ScrollRow>
  );
}

export function ExternalLinksRow({ links }: { links: { label: string; url: string }[] }) {
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a
          key={l.url}
          href={l.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-base-raised border border-base-border text-ink-soft hover:text-ink hover:border-accent-dim transition-colors duration-200"
        >
          {l.label} <ExternalLink size={11} />
        </a>
      ))}
    </div>
  );
}

export function TrailerRow({ trailers }: { trailers: { name: string; url: string | null; thumbnailUrl?: string | null }[] }) {
  const playable = trailers.filter((t) => t.url);
  if (!playable.length) return null;
  return (
    <ScrollRow>
      {playable.map((t) => (
        <a
          key={t.url}
          href={t.url!}
          target="_blank"
          rel="noreferrer"
          className="flex flex-col gap-1.5 w-[220px] shrink-0 snap-start group"
        >
          <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-base-raised border border-base-border">
            {t.thumbnailUrl && <SafeImg src={t.thumbnailUrl} alt="" fill sizes="220px" className="object-cover" />}
            <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition-colors duration-200">
              <div className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center">
                <Play size={16} className="text-black ml-0.5" fill="currentColor" />
              </div>
            </div>
          </div>
          <span className="text-xs text-ink-soft truncate">{t.name}</span>
        </a>
      ))}
    </ScrollRow>
  );
}

// ---------------------------------------------------------------------
// Unified info panel — one card for all the "secondary" metadata a title
// has (status/runtime/budget/language/companies/watch providers/...)
// instead of half a dozen separate little sections competing for
// attention with the overview, cast, and galleries.
// ---------------------------------------------------------------------

export type LogoGroup = { label: string; urls: string[]; fallbackText?: string | null };
export type WatchOption = { name: string; logoUrl: string | null };

export function InfoPanel({
  facts,
  logoGroups = [],
  watch,
  watchLink,
}: {
  facts: Fact[];
  logoGroups?: LogoGroup[];
  watch?: WatchOption[];
  watchLink?: string | null;
}) {
  const shownFacts = facts.filter((f) => f.value !== null && f.value !== undefined && f.value !== "");
  const shownGroups = logoGroups.filter((g) => g.urls.length > 0 || g.fallbackText);
  const hasWatch = !!watch && watch.length > 0;

  if (!shownFacts.length && !shownGroups.length && !hasWatch) return null;

  return (
    <div className="surface-card rounded-card p-5 flex flex-col gap-5">
      {shownFacts.length > 0 && (
        <div>
          <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-3">Details</div>
          <FactGrid facts={shownFacts} columns={2} />
        </div>
      )}

      {hasWatch && (
        <div className={shownFacts.length ? "pt-5 border-t border-base-border" : ""}>
          <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-2">Where to watch</div>
          <div className="flex items-center gap-2 flex-wrap">
            {watch!.map((p) =>
              watchLink ? (
                <a
                  key={p.name}
                  href={watchLink}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open ${p.name} via JustWatch`}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-base-raised border border-base-border hover:border-accent-dim transition-colors duration-200 cursor-pointer"
                >
                  {p.logoUrl && (
                    <div className="w-5 h-5 rounded overflow-hidden relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.logoUrl} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <span className="text-xs text-ink-soft">{p.name}</span>
                </a>
              ) : (
                <div key={p.name} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-base-raised border border-base-border" title={p.name}>
                  {p.logoUrl && (
                    <div className="w-5 h-5 rounded overflow-hidden relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.logoUrl} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <span className="text-xs text-ink-soft">{p.name}</span>
                </div>
              )
            )}
            {watchLink && (
              <a href={watchLink} target="_blank" rel="noreferrer" className="text-[11px] text-ink-faint hover:text-accent-bright ml-1">
                via JustWatch
              </a>
            )}
          </div>
        </div>
      )}

      {shownGroups.map((g, i) => (
        <div key={g.label} className={i > 0 || hasWatch || shownFacts.length ? "pt-5 border-t border-base-border" : ""}>
          <div className="text-[10px] uppercase tracking-wide text-ink-faint mb-2">{g.label}</div>
          {g.urls.length > 0 ? <LogoRow urls={g.urls} /> : <p className="text-ink-soft text-sm">{g.fallbackText}</p>}
        </div>
      ))}
    </div>
  );
}

export function formatMoney(n: number | null | undefined): string | null {
  if (!n) return null;
  return `$${n.toLocaleString("en-US")}`;
}

export function formatRuntime(minutes: number | null | undefined): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatDuration(ms: number | null | undefined): string | null {
  if (!ms) return null;
  const totalSeconds = Math.round(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
