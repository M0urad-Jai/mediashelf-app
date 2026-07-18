"use client";

import Image, { ImageProps } from "next/image";
import { ExternalLink } from "lucide-react";

// Shared building blocks for the provider-specific "rich details"
// sections on the item detail page (src/components/detail/*Sections.tsx).
// Kept deliberately plain — these render whatever a section hands them,
// with no provider-specific knowledge — so the same primitives work for
// TMDB, AniList, Open Library, and MusicBrainz alike.

export function Section({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`mb-7 ${className}`}>
      <h2 className="text-[11px] font-medium tracking-wide text-ink-faint mb-2.5 uppercase">{title}</h2>
      {children}
    </div>
  );
}

export function Prose({ children }: { children: React.ReactNode }) {
  return <p className="text-ink-soft text-sm leading-relaxed whitespace-pre-line">{children}</p>;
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

export function FactGrid({ facts }: { facts: Fact[] }) {
  const shown = facts.filter((f) => f.value !== null && f.value !== undefined && f.value !== "");
  if (!shown.length) return null;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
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

export type PersonCardData = { name: string; subtitle?: string | null; imageUrl?: string | null; href?: string | null };

export function PersonGrid({ people }: { people: PersonCardData[] }) {
  if (!people.length) return null;
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
      {people.map((p, i) => (
        <PersonCard key={`${p.name}-${i}`} {...p} />
      ))}
    </div>
  );
}

function PersonCard({ name, subtitle, imageUrl, href }: PersonCardData) {
  const inner = (
    <div className="flex flex-col gap-1.5">
      <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-base-raised border border-base-border">
        {imageUrl && <SafeImg src={imageUrl} alt="" fill sizes="120px" className="object-cover" />}
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium text-ink truncate">{name}</div>
        {subtitle && <div className="text-[11px] text-ink-faint truncate">{subtitle}</div>}
      </div>
    </div>
  );
  if (!href) return inner;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="hover:opacity-80 transition-opacity duration-200">
      {inner}
    </a>
  );
}

export type PosterCardData = { title: string; subtitle?: string | null; imageUrl?: string | null; href?: string | null };

export function PosterRow({ items }: { items: PosterCardData[] }) {
  if (!items.length) return null;
  return (
    <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
      {items.map((it, i) => {
        const inner = (
          <div className="flex flex-col gap-1.5 w-[110px] shrink-0">
            <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-base-raised border border-base-border">
              {it.imageUrl && <SafeImg src={it.imageUrl} alt="" fill sizes="110px" className="object-cover" />}
            </div>
            <div className="text-xs font-medium text-ink truncate">{it.title}</div>
            {it.subtitle && <div className="text-[11px] text-ink-faint truncate">{it.subtitle}</div>}
          </div>
        );
        if (!it.href) return <div key={`${it.title}-${i}`}>{inner}</div>;
        return (
          <a key={`${it.title}-${i}`} href={it.href} target="_blank" rel="noreferrer" className="hover:opacity-80 transition-opacity duration-200">
            {inner}
          </a>
        );
      })}
    </div>
  );
}

export function ImageStrip({ urls, aspect = "video" }: { urls: string[]; aspect?: "video" | "portrait" }) {
  if (!urls.length) return null;
  const aspectClass = aspect === "video" ? "aspect-video" : "aspect-[2/3]";
  const widthClass = aspect === "video" ? "w-[200px]" : "w-[110px]";
  return (
    <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1">
      {urls.map((url, i) => (
        <div key={i} className={`relative ${aspectClass} ${widthClass} shrink-0 rounded-lg overflow-hidden bg-base-raised border border-base-border`}>
          <SafeImg src={url} alt="" fill sizes="200px" className="object-cover" />
        </div>
      ))}
    </div>
  );
}

export function LogoStrip({ urls }: { urls: string[] }) {
  if (!urls.length) return null;
  return (
    <div className="flex flex-wrap gap-3 items-center">
      {urls.map((url, i) => (
        <div key={i} className="relative h-10 w-24 rounded bg-white/5 border border-base-border p-1.5">
          <SafeImg src={url} alt="" fill sizes="96px" className="object-contain" />
        </div>
      ))}
    </div>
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

export function TrailerRow({ trailers }: { trailers: { name: string; url: string | null }[] }) {
  const playable = trailers.filter((t) => t.url);
  if (!playable.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {playable.slice(0, 3).map((t) => (
        <a
          key={t.url}
          href={t.url!}
          target="_blank"
          rel="noreferrer"
          className="surface-card rounded-card p-3 flex items-center gap-3 hover:border-accent-dim border border-transparent transition-colors duration-200"
        >
          <div className="w-16 h-10 rounded bg-accent-gradient flex items-center justify-center shrink-0 text-white text-xs">▶</div>
          <span className="text-sm text-ink-soft truncate">{t.name}</span>
        </a>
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
