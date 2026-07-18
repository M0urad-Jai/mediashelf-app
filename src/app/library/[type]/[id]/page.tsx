"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { MediaItem, ItemStatus, MediaType } from "@prisma/client";
import {
  ExternalLink,
  Trash2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  PlayCircle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  MessageCircle,
} from "lucide-react";
import { MEDIA_CONFIG, slugToMediaType, QUEUE_PRIORITIES, QUEUE_CONFIG } from "@/lib/mediaConfig";
import { findItLink } from "@/lib/findLinks";
import RatingStars from "@/components/RatingStars";
import { useToast } from "@/components/ToastProvider";
import TmdbSections from "@/components/detail/TmdbSections";
import AniListSections from "@/components/detail/AniListSections";
import OpenLibrarySections from "@/components/detail/OpenLibrarySections";
import MusicBrainzSections from "@/components/detail/MusicBrainzSections";
import type { TmdbRichDetails } from "@/lib/providers/tmdb";
import type { AniListRichDetails } from "@/lib/providers/anilist";
import type { OpenLibraryRichDetails } from "@/lib/providers/openLibrary";
import type { MusicBrainzRichDetails } from "@/lib/providers/musicbrainz";

// Which verb group a media type belongs to, so status labels read naturally
// ("Watched" for a movie, "Read" for a book, "Listened" for an album)
// instead of a one-size-fits-all label. Mirrors the verbFor() grouping
// already used on the dashboard.
const VERB_GROUP: Record<MediaType, "watch" | "read" | "listen"> = {
  MOVIE: "watch", SHOW: "watch", ANIME: "watch",
  BOOK: "read", MANGA: "read",
  ALBUM: "listen",
};

const STATUS_LABELS: Record<"watch" | "read" | "listen", Record<ItemStatus, string>> = {
  watch: { PLANNED: "To Watch", IN_PROGRESS: "Watching", COMPLETED: "Watched", DNF: "DNF" },
  read: { PLANNED: "To Read", IN_PROGRESS: "Reading", COMPLETED: "Read", DNF: "DNF" },
  listen: { PLANNED: "To Listen", IN_PROGRESS: "Listening", COMPLETED: "Listened", DNF: "DNF" },
};

const REWATCH_LABEL: Record<"watch" | "read" | "listen", { action: string; pastPlural: string }> = {
  watch: { action: "Log a rewatch", pastPlural: "Watched" },
  read: { action: "Log a reread", pastPlural: "Read" },
  listen: { action: "Log a relisten", pastPlural: "Listened" },
};

const STATUS_ORDER: { value: ItemStatus; icon: typeof Bookmark; color: string }[] = [
  { value: "PLANNED", icon: Bookmark, color: "#7B7F8E" },
  { value: "IN_PROGRESS", icon: PlayCircle, color: "#6D7CFF" },
  { value: "COMPLETED", icon: CheckCircle2, color: "#42D17A" },
  { value: "DNF", icon: XCircle, color: "#FF5D73" },
];

type SiblingItem = { id: string; title: string };

export default function ItemDetailPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const toast = useToast();
  const type = slugToMediaType(params.type);

  const [item, setItem] = useState<MediaItem | null>(null);
  const [notes, setNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notFoundState, setNotFoundState] = useState(false);
  const [richData, setRichData] = useState<unknown>(null);
  const [richLoading, setRichLoading] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [siblings, setSiblings] = useState<SiblingItem[] | null>(null);
  const [rewatchDate, setRewatchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loggingRewatch, setLoggingRewatch] = useState(false);

  const loadRichDetails = useCallback(async (forceRefresh = false) => {
    setRichLoading(true);
    const url = `/api/items/${params.id}/rich-details${forceRefresh ? "?refresh=1" : ""}`;
    const r = await fetch(url);
    const d = await r.json();
    setRichData(d.data ?? null);
    setRichLoading(false);
  }, [params.id]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/items/${params.id}`);
    if (res.status === 404) {
      setNotFoundState(true);
      setLoading(false);
      return;
    }
    const data = await res.json();
    setItem(data.item);
    setNotes(data.item.notes || "");
    setLoading(false);
  }, [params.id]);

  useEffect(() => {
    load();
    loadRichDetails();
  }, [load, loadRichDetails]);

  // Sibling list (same type, default recency order) for the prev/next nav
  // at the top of the page — reuses the same listing endpoint the library
  // grid itself calls.
  useEffect(() => {
    if (!type) return;
    fetch(`/api/items?type=${type}&sort=-updatedAt`)
      .then((r) => r.json())
      .then((d) => setSiblings((d.items ?? []).map((i: MediaItem) => ({ id: i.id, title: i.title }))))
      .catch(() => setSiblings(null));
  }, [type]);

  async function patch(fields: Record<string, unknown>, quiet = false) {
    if (!item) return;
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    const data = await res.json();
    if (res.ok) {
      setItem(data.item);
      if (!quiet) toast.push("Updated", "success");
    } else {
      toast.push("Couldn't save that change", "error");
    }
  }

  async function saveNotes() {
    if (!item) return;
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
    if (res.ok) {
      const data = await res.json();
      setItem(data.item);
      setNotesSaved(true);
    }
  }

  async function logRewatch() {
    if (!item) return;
    setLoggingRewatch(true);
    await patch({ finishedAt: rewatchDate, rewatchCount: (item.rewatchCount ?? 0) + 1 }, true);
    setLoggingRewatch(false);
    toast.push("Logged", "success");
  }

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([load(), loadRichDetails(true)]);
    setRefreshing(false);
    toast.push("Refreshed", "success");
  }

  function askLibrarian() {
    toast.push("The AI librarian isn't built yet — coming in a future update.", "info");
  }

  async function handleDelete() {
    if (!item) return;
    if (!confirm(`Remove "${item.title}" from your shelf?`)) return;
    await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    toast.push(`Removed "${item.title}"`, "success");
    router.push(`/library/${MEDIA_CONFIG[item.type].slug}`);
  }

  if (!type) return null;
  const cfg = MEDIA_CONFIG[type];

  if (loading) {
    return (
      <div className="px-6 py-10 max-w-6xl mx-auto">
        <div className="skeleton h-8 w-2/3 mb-3" />
        <div className="skeleton h-4 w-1/3 mb-6" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  if (notFoundState || !item) {
    return (
      <div className="px-6 py-10 max-w-2xl mx-auto text-center">
        <p className="text-ink-soft">Couldn&apos;t find that item.</p>
        <Link href={`/library/${cfg.slug}`} className="text-accent-bright text-sm hover:underline">
          Back to {cfg.label.toLowerCase()}
        </Link>
      </div>
    );
  }

  const link = findItLink(item);
  const genreTags = item.genres ? item.genres.split(",").map((g) => g.trim()).filter(Boolean) : item.genre ? [item.genre] : [];
  const metaLine = [item.year, item.runtimeMinutes ? `${item.runtimeMinutes} min` : null].filter(Boolean).join("  ");
  const verbGroup = VERB_GROUP[type];

  const currentIndex = siblings?.findIndex((s) => s.id === item.id) ?? -1;
  const nextSibling = siblings && currentIndex >= 0 ? siblings[currentIndex - 1] : undefined; // desc order: index-1 is more recent/"next"
  const prevSibling = siblings && currentIndex >= 0 ? siblings[currentIndex + 1] : undefined;
  const adjacentLink = nextSibling ?? prevSibling;
  const adjacentIsNext = !!nextSibling;

  return (
    <div className="px-6 py-10 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8 gap-4">
        <Link href={`/library/${cfg.slug}`} className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 shrink-0">
          ← Back to {cfg.label}
        </Link>
        {adjacentLink && (
          <Link
            href={`/library/${cfg.slug}/${adjacentLink.id}`}
            className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 min-w-0 truncate"
          >
            {!adjacentIsNext && <ChevronLeft size={15} className="shrink-0" />}
            <span className="truncate">{adjacentLink.title}</span>
            {adjacentIsNext && <ChevronRight size={15} className="shrink-0" />}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 items-start">
        {/* Left rail — poster + all interaction controls */}
        <div className="flex flex-col gap-3 lg:sticky lg:top-6">
          <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-base-raised border border-base-border">
            {item.coverUrl ? (
              <Image src={item.coverUrl} alt="" fill sizes="280px" className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="font-display text-4xl text-ink-faint">{cfg.drawerCode}</span>
              </div>
            )}
          </div>

          <section className="surface-card rounded-card p-4">
            <h2 className="text-xs font-medium text-ink-soft mb-3">
              {verbGroup === "watch" ? "Watch Status" : verbGroup === "read" ? "Read Status" : "Listen Status"}
            </h2>
            <div className="flex justify-between gap-1">
              {STATUS_ORDER.map(({ value, icon: Icon, color }) => {
                const selected = item.status === value;
                return (
                  <button
                    key={value}
                    onClick={() => patch({ status: value })}
                    className="flex flex-col items-center gap-1.5 flex-1 group"
                  >
                    <span
                      className="w-9 h-9 rounded-full flex items-center justify-center transition-colors duration-200"
                      style={{ backgroundColor: selected ? color : "transparent" }}
                    >
                      <Icon size={18} className={selected ? "" : "text-ink-faint group-hover:text-ink-soft"} color={selected ? "#fff" : undefined} />
                    </span>
                    <span className={`text-[10px] leading-tight ${selected ? "text-ink font-medium" : "text-ink-faint"}`}>
                      {STATUS_LABELS[verbGroup][value]}
                    </span>
                  </button>
                );
              })}
            </div>
            {item.rewatchCount > 0 && (
              <p className="text-[11px] text-ink-faint text-center mt-3">
                {REWATCH_LABEL[verbGroup].pastPlural} {item.rewatchCount + 1}×
              </p>
            )}
          </section>

          <section className="surface-card rounded-card p-4 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-soft">Rating</span>
            <div className="flex items-center gap-2">
              <RatingStars value={item.rating} onChange={(v) => patch({ rating: v }, true)} size="md" />
              <span className="text-xs text-ink-faint w-7 text-right">{item.rating != null ? item.rating.toFixed(1) : "—"}</span>
            </div>
          </section>

          <section className="surface-card rounded-card p-4 flex items-center justify-between">
            <span className="text-xs font-medium text-ink-soft">Queue</span>
            <div className="flex border border-base-border rounded-lg overflow-hidden">
              {QUEUE_PRIORITIES.map((q) => (
                <button
                  key={q}
                  onClick={() => patch({ queuePriority: q }, true)}
                  className={`px-2.5 py-1 text-[11px] transition-colors duration-200 ${
                    item.queuePriority === q ? "bg-accent text-white" : "text-ink-faint hover:bg-base-raised"
                  }`}
                >
                  {QUEUE_CONFIG[q].label}
                </button>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-card p-4">
            <span className="text-xs font-medium text-ink-soft block mb-2">Notes</span>
            <textarea
              className="input min-h-[80px] resize-y w-full text-sm"
              value={notes}
              onChange={(e) => { setNotes(e.target.value); setNotesSaved(false); }}
              onBlur={saveNotes}
              placeholder="Add notes..."
            />
            <p className="text-[10px] text-ink-faint mt-1">{notesSaved ? "Saved" : "Saves when you click away"}</p>
          </section>

          {item.status === "COMPLETED" && (
            <section className="surface-card rounded-card p-4">
              <span className="text-xs font-medium text-ink-soft block mb-2">{REWATCH_LABEL[verbGroup].action}</span>
              <div className="flex gap-2">
                <input
                  type="date"
                  className="input flex-1 text-sm"
                  value={rewatchDate}
                  onChange={(e) => setRewatchDate(e.target.value)}
                />
                <button onClick={logRewatch} disabled={loggingRewatch} className="btn-secondary shrink-0 text-sm">
                  {loggingRewatch ? "…" : "Log"}
                </button>
              </div>
            </section>
          )}

          <button
            onClick={askLibrarian}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-accent text-white text-sm font-medium hover:bg-accent-bright transition-colors duration-200"
          >
            <MessageCircle size={15} />
            Ask Librarian
          </button>

          <div className="flex gap-2">
            <button onClick={handleRefresh} disabled={refreshing} className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-xs">
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              Refresh
            </button>
            <button onClick={handleDelete} className="btn-secondary flex-1 flex items-center justify-center gap-1.5 text-xs text-danger">
              <Trash2 size={13} />
              Delete
            </button>
          </div>

          <button
            onClick={() => setDetailsExpanded((v) => !v)}
            className="flex items-center gap-1.5 text-[11px] text-ink-faint hover:text-ink-soft mt-1"
          >
            <ChevronDown size={12} className={`transition-transform duration-200 ${detailsExpanded ? "rotate-180" : ""}`} />
            More details
          </button>

          {detailsExpanded && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <NumberField label={`Progress (${cfg.unitLabel})`} value={item.progress} onCommit={(v) => patch({ progress: v }, true)} />
                <NumberField label={`Total ${cfg.unitLabel}`} value={item.totalUnits} onCommit={(v) => patch({ totalUnits: v }, true)} />
              </div>
              <div className="text-[11px] text-ink-faint flex flex-col gap-1">
                <span>Source: {item.externalSource || "Manually entered"}</span>
                <span>Added {new Date(item.createdAt).toLocaleDateString()}</span>
                <span>Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          )}
        </div>

        {/* Right column — everything about the item itself */}
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold leading-tight">{item.title}</h1>
          {item.creator && <p className="text-ink-soft mt-1.5">{item.creator}</p>}
          {metaLine && <p className="text-ink-faint text-sm mt-1">{metaLine}</p>}

          {!richData && genreTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {genreTags.map((g) => (
                <span key={g} className="text-xs px-2.5 py-1 rounded-full bg-base-raised text-ink-soft border border-base-border">
                  {g}
                </span>
              ))}
            </div>
          )}

          <div className="border-t border-base-border my-6" />

          {richData ? (
            <RichSections item={item} data={richData} />
          ) : (
            <>
              {richLoading && (
                <div className="flex flex-col gap-3 mb-6">
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-5/6" />
                  <div className="skeleton h-4 w-2/3" />
                </div>
              )}
              {!richLoading && item.overview && (
                <div className="mb-6">
                  <h2 className="text-[11px] font-medium tracking-wide text-ink-faint mb-2">OVERVIEW</h2>
                  <p className="text-ink-soft text-sm leading-relaxed">{item.overview}</p>
                </div>
              )}
            </>
          )}

          <div className="flex flex-wrap gap-2 mt-2">
            {item.externalUrl ? (
              <LinkPill href={item.externalUrl} label={sourceLabel(item.externalSource)} />
            ) : (
              <LinkPill href={link.url} label={link.label} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RichSections({ item, data }: { item: MediaItem; data: unknown }) {
  switch (item.externalSource) {
    case "TMDB":
      return <TmdbSections data={data as TmdbRichDetails} itemId={item.id} />;
    case "ANILIST":
      return <AniListSections data={data as AniListRichDetails} />;
    case "OPEN_LIBRARY":
      return <OpenLibrarySections data={data as OpenLibraryRichDetails} />;
    case "MUSICBRAINZ":
      return <MusicBrainzSections data={data as MusicBrainzRichDetails} />;
    default:
      return item.overview ? (
        <div className="mb-6">
          <h2 className="text-[11px] font-medium tracking-wide text-ink-faint mb-2">OVERVIEW</h2>
          <p className="text-ink-soft text-sm leading-relaxed">{item.overview}</p>
        </div>
      ) : null;
  }
}

function sourceLabel(externalSource: string | null) {
  switch (externalSource) {
    case "TMDB": return "TMDB";
    case "OPEN_LIBRARY": return "Open Library";
    case "MUSICBRAINZ": return "MusicBrainz";
    case "ANILIST": return "AniList";
    default: return "Source";
  }
}

function LinkPill({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-base-raised border border-base-border text-ink-soft hover:text-ink hover:border-accent-dim transition-colors duration-200"
    >
      {label} <ExternalLink size={11} />
    </a>
  );
}

function NumberField({ label, value, onCommit }: { label: string; value: number | null; onCommit: (v: number | null) => void }) {
  const [local, setLocal] = useState(value?.toString() ?? "");
  useEffect(() => { setLocal(value?.toString() ?? ""); }, [value]);
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs text-ink-soft">{label}</span>
      <input className="input" type="number" value={local} onChange={(e) => setLocal(e.target.value)} onBlur={() => onCommit(local === "" ? null : Number(local))} />
    </label>
  );
}
