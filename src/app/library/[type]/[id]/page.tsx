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
  CalendarCheck,
  CalendarPlus,
  Clock,
  ImagePlus,
  Heart,
} from "lucide-react";
import { MEDIA_CONFIG, slugToMediaType, QUEUE_PRIORITIES, QUEUE_CONFIG, STATUS_ACTIVE_BG } from "@/lib/mediaConfig";
import { findItLink } from "@/lib/findLinks";
import RatingStars from "@/components/RatingStars";
import { useToast } from "@/components/ToastProvider";
import TmdbSections from "@/components/detail/TmdbSections";
import AniListSections from "@/components/detail/AniListSections";
import OpenLibrarySections from "@/components/detail/OpenLibrarySections";
import MusicBrainzSections from "@/components/detail/MusicBrainzSections";
import GameSections from "@/components/detail/GameSections";
import PosterPickerModal from "@/components/detail/PosterPickerModal";
import RelatedAddDialog from "@/components/detail/RelatedAddDialog";
import type { RelatedItemRef } from "@/components/detail/shared";
import type { TmdbRichDetails } from "@/lib/providers/tmdb";
import type { AniListRichDetails, AnimeSupplement } from "@/lib/providers/anilist";
import type { OpenLibraryRichDetails } from "@/lib/providers/openLibrary";
import type { MusicBrainzRichDetails } from "@/lib/providers/musicbrainz";
import type { RawgRichDetails } from "@/lib/providers/rawg";

// Which verb group a media type belongs to, so status labels read naturally
// ("Watched" for a movie, "Read" for a book, "Listened" for an album)
// instead of a one-size-fits-all label. Mirrors the verbFor() grouping
// already used on the dashboard.
const VERB_GROUP: Record<MediaType, "watch" | "read" | "listen" | "play"> = {
  MOVIE: "watch", SHOW: "watch", ANIME: "watch",
  BOOK: "read", MANGA: "read",
  ALBUM: "listen",
  GAME: "play",
};

const STATUS_LABELS: Record<"watch" | "read" | "listen" | "play", Record<ItemStatus, string>> = {
  watch: { PLANNED: "To Watch", IN_PROGRESS: "Watching", COMPLETED: "Watched", DNF: "DNF" },
  read: { PLANNED: "To Read", IN_PROGRESS: "Reading", COMPLETED: "Read", DNF: "DNF" },
  listen: { PLANNED: "To Listen", IN_PROGRESS: "Listening", COMPLETED: "Listened", DNF: "DNF" },
  play: { PLANNED: "To Play", IN_PROGRESS: "Playing", COMPLETED: "Completed", DNF: "Dropped" },
};

const REWATCH_LABEL: Record<"watch" | "read" | "listen" | "play", { action: string; pastPlural: string }> = {
  watch: { action: "Log a rewatch", pastPlural: "Watched" },
  read: { action: "Log a reread", pastPlural: "Read" },
  listen: { action: "Log a relisten", pastPlural: "Listened" },
  play: { action: "Log a replay", pastPlural: "Played" },
};

const STATUS_ORDER: { value: ItemStatus; icon: typeof Bookmark }[] = [
  { value: "PLANNED", icon: Bookmark },
  { value: "IN_PROGRESS", icon: PlayCircle },
  { value: "COMPLETED", icon: CheckCircle2 },
  { value: "DNF", icon: XCircle },
];

type SiblingItem = { id: string; title: string };

// What "mark everything watched" means for a SHOW/ANIME depends on which
// provider we have rich data from — TMDB gives real season/episode counts,
// AniList gives one flat episode count. Returns null when we don't have
// enough info yet (rich data still loading, or a manually-entered item
// with no episode structure at all) so the caller can fall back to the
// generic progress/totalUnits-only completion.
function buildFullyWatchedEpisodeProgress(
  item: MediaItem,
  richData: unknown
): { episodeProgress: Record<string, number[]>; totalEpisodes: number } | null {
  if (item.externalSource === "TMDB" && richData) {
    const seasons = (richData as TmdbRichDetails).seasons;
    if (!seasons || seasons.length === 0) return null;
    const episodeProgress: Record<string, number[]> = {};
    let totalEpisodes = 0;
    for (const s of seasons) {
      if (s.episodeCount > 0) {
        episodeProgress[String(s.seasonNumber)] = Array.from({ length: s.episodeCount }, (_, i) => i + 1);
        totalEpisodes += s.episodeCount;
      }
    }
    return totalEpisodes > 0 ? { episodeProgress, totalEpisodes } : null;
  }
  if (item.externalSource === "ANILIST" && richData) {
    const d = richData as AniListRichDetails;
    const isManga = d.chapters != null || d.volumes != null;
    if (isManga || !d.episodes || d.episodes <= 0) return null;
    return {
      episodeProgress: { "1": Array.from({ length: d.episodes }, (_, i) => i + 1) },
      totalEpisodes: d.episodes,
    };
  }
  return null;
}

export default function ItemDetailPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const toast = useToast();
  const type = slugToMediaType(params.type);

  const [item, setItem] = useState<MediaItem | null>(null);
  const [notes, setNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(true);
  const [notesFocused, setNotesFocused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [calendarSyncing, setCalendarSyncing] = useState(false);
  const [notFoundState, setNotFoundState] = useState(false);
  const [richData, setRichData] = useState<unknown>(null);
  const [richLoading, setRichLoading] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [siblings, setSiblings] = useState<SiblingItem[] | null>(null);
  const [rewatchDate, setRewatchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loggingRewatch, setLoggingRewatch] = useState(false);
  const [posterPickerOpen, setPosterPickerOpen] = useState(false);
  const [posterFading, setPosterFading] = useState(false);
  const [openingRelated, setOpeningRelated] = useState(false);
  const [pendingRelated, setPendingRelated] = useState<RelatedItemRef | null>(null);
  const [addingRelated, setAddingRelated] = useState(false);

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
  // at the top of the page. Cached in sessionStorage so revisiting any
  // item in the same type doesn't re-fetch the whole library every time.
  // Bumped on PATCH/DELETE so the order reflects local edits.
  useEffect(() => {
    if (!type) return;
    const key = `mediashelf:siblings:${type}`;
    try {
      const cached = sessionStorage.getItem(key);
      if (cached) {
        const parsed = JSON.parse(cached) as { ts: number; items: SiblingItem[] };
        // 5-minute TTL — long enough for typical navigation, short enough
        // that the list won't get out of sync with reality.
        if (Date.now() - parsed.ts < 5 * 60 * 1000) {
          setSiblings(parsed.items);
          return;
        }
      }
    } catch {
      // sessionStorage may be unavailable (private mode, etc.) — fall through.
    }
    fetch(`/api/items?type=${type}&sort=-updatedAt`)
      .then((r) => r.json())
      .then((d) => {
        const list = (d.items ?? []).map((i: MediaItem) => ({ id: i.id, title: i.title }));
        setSiblings(list);
        try { sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), items: list })); } catch {}
      })
      .catch(() => setSiblings(null));
  }, [type]);

  // Any successful PATCH/DELETE may shift the sibling order (status
  // change moves the item to the top of "recently updated"), so the
  // safest behaviour is to drop the cache and let the next mount refill
  // it. A targeted update would be more correct, but the cache exists
  // purely to avoid the redundant re-fetch, not to be authoritative.
  const invalidateSiblings = useCallback(() => {
    if (!type) return;
    try { sessionStorage.removeItem(`mediashelf:siblings:${type}`); } catch {}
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
      invalidateSiblings();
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

  // The top-level status buttons used to only set `status`, which let a
  // show/movie say "Watched" while its episode checkboxes or progress bar
  // still showed 0 — the two tracks could silently disagree. Marking
  // Watched/Completed now also fills in what "all of it" means for the
  // item's type: every episode in every season for a show/anime (reusing
  // the same rich provider data the season checkboxes use), or full
  // progress + a finished date for anything tracked by a single number
  // (movies, books, manga, albums). Every other status change behaves
  // exactly as before.
  async function handleStatusChange(value: ItemStatus) {
    if (!item) return;
    if (value !== "COMPLETED") {
      await patch({ status: value });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const full = (type === "SHOW" || type === "ANIME") ? buildFullyWatchedEpisodeProgress(item, richData) : null;

    if (full) {
      await patch({
        status: "COMPLETED",
        episodeProgress: full.episodeProgress,
        progress: full.totalEpisodes,
        totalUnits: full.totalEpisodes,
        finishedAt: item.finishedAt ?? today,
      });
    } else {
      await patch({
        status: "COMPLETED",
        ...(item.totalUnits != null ? { progress: item.totalUnits } : {}),
        finishedAt: item.finishedAt ?? today,
      });
    }
  }

  async function logRewatch() {
    if (!item) return;
    setLoggingRewatch(true);
    await patch({ finishedAt: rewatchDate, rewatchCount: (item.rewatchCount ?? 0) + 1 }, true);
    // Also drop a REWATCH entry on the calendar so re-watches show up
    // there alongside upcoming releases/episodes, not just on this item's
    // own history. Best-effort — a failure here shouldn't block the log.
    try {
      await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          type: "REWATCH",
          date: rewatchDate,
          mediaItemId: item.id,
        }),
      });
    } catch {
      // Non-critical — the rewatch itself was still logged on the item.
    }
    setLoggingRewatch(false);
    toast.push("Logged", "success");
  }

  async function handleToggleCalendar() {
    if (!item || calendarSyncing) return;
    setCalendarSyncing(true);
    const method = item.calendarTrackingEnabled ? "DELETE" : "POST";
    const res = await fetch(`/api/items/${item.id}/calendar-sync`, { method });
    if (res.ok) {
      setItem({ ...item, calendarTrackingEnabled: !item.calendarTrackingEnabled });
      toast.push(item.calendarTrackingEnabled ? "Removed from calendar" : "Tracking in calendar", "success");
    } else {
      toast.push("Couldn't update calendar tracking", "error");
    }
    setCalendarSyncing(false);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([load(), loadRichDetails(true)]);
    setRefreshing(false);
    toast.push("Refreshed", "success");
  }

  async function handleSelectPoster(url: string) {
    if (!item || url === item.coverUrl) return;
    setPosterFading(true);
    await patch({ coverUrl: url }, true);
    // Brief fade lets the swap read as a transition rather than a jump-cut.
    setTimeout(() => setPosterFading(false), 200);
  }

  // Clicking a recommended/similar/related title never adds it silently.
  // If it's already in the library, just open it — nothing to confirm.
  // Otherwise, ask first (setPendingRelated opens the confirmation
  // dialog) and only create it once the user explicitly clicks Add.
  async function handleOpenRelated(ref: RelatedItemRef) {
    if (openingRelated) return;
    setOpeningRelated(true);
    try {
      const params = new URLSearchParams({ externalSource: ref.externalSource, externalId: ref.externalId });
      const res = await fetch(`/api/items/find-or-create?${params}`);
      const data = await res.json();
      if (res.ok && data.item) {
        router.push(`/library/${MEDIA_CONFIG[data.item.type as MediaType].slug}/${data.item.id}`);
        return;
      }
      setPendingRelated(ref);
    } catch {
      toast.push("Couldn't check that title", "error");
    } finally {
      setOpeningRelated(false);
    }
  }

  async function confirmAddRelated() {
    if (!pendingRelated || addingRelated) return;
    setAddingRelated(true);
    try {
      const res = await fetch("/api/items/find-or-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingRelated),
      });
      const data = await res.json();
      if (!res.ok || !data.item) {
        toast.push("Couldn't add that title", "error");
        return;
      }
      setPendingRelated(null);
      router.push(`/library/${MEDIA_CONFIG[data.item.type as MediaType].slug}/${data.item.id}`);
    } finally {
      setAddingRelated(false);
    }
  }

  // Keeps the generic progress/totalUnits fields (used by the dashboard's
  // "Continue" progress bar and everywhere else in the app that shows
  // simple X/Y progress) in sync with the detailed per-episode tracking
  // below, so nothing else needs its own special case for shows/anime.
  //
  // Status is likewise derived purely from watched-count vs total, every
  // time progress changes — 0 watched -> Planned, some but not all ->
  // Watching, all -> Watched. Since it's recomputed fresh on every toggle
  // rather than tracked as separate state, unchecking an episode after
  // finishing naturally drops back to Watching (or all the way to
  // Planned) with no special-case "revert" logic needed. Only kicks in
  // when the total episode count is actually known — AniList entries
  // without an episode count keep whatever status was already set.
  async function updateEpisodeProgress(next: Record<string, number[]>, totalEpisodes: number | null) {
    if (!item) return;
    const watched = Object.values(next).reduce((sum, arr) => sum + arr.length, 0);
    const nextStatus: ItemStatus | null =
      totalEpisodes && totalEpisodes > 0
        ? watched <= 0
          ? "PLANNED"
          : watched >= totalEpisodes
          ? "COMPLETED"
          : "IN_PROGRESS"
        : null;

    await patch(
      {
        episodeProgress: next,
        progress: watched,
        totalUnits: totalEpisodes ?? item.totalUnits,
        ...(nextStatus ? { status: nextStatus } : {}),
      },
      true
    );
  }

  function askLibrarian() {
    toast.push("The AI librarian isn't built yet — coming in a future update.", "info");
  }

  async function handleDelete() {
    if (!item) return;
    if (!confirm(`Remove "${item.title}" from your shelf?`)) return;
    await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    invalidateSiblings();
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
  const verbGroup = VERB_GROUP[type];
  const posterCandidates = getPosterCandidates(item, richData);
  const backdropUrl = getBackdropUrl(item, richData);

  const currentIndex = siblings?.findIndex((s) => s.id === item.id) ?? -1;
  const nextSibling = siblings && currentIndex >= 0 ? siblings[currentIndex - 1] : undefined; // desc order: index-1 is more recent/"next"
  const prevSibling = siblings && currentIndex >= 0 ? siblings[currentIndex + 1] : undefined;

  return (
    <div className="relative">
      {/* Backdrop hero — spans the top of the page behind the nav/poster/
          title. -z-10 guarantees it paints behind normal-flow content
          regardless of DOM order, so no explicit z-index is needed below. */}
      <div className="absolute inset-x-0 top-0 h-[320px] md:h-[380px] -z-10 overflow-hidden pointer-events-none">
        {backdropUrl && (
          <Image
            key={backdropUrl}
            src={backdropUrl}
            alt=""
            fill
            sizes="100vw"
            priority
            className="object-cover scale-110 blur-xl opacity-60 contrast-110 saturate-[1.15]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-base/10 via-base/55 to-base" />
        <div className="absolute inset-0 backdrop-blur-[2px]" />
      </div>

      <div className="relative px-6 py-10 max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8 gap-4">
          <Link href={`/library/${cfg.slug}`} className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 shrink-0">
            ← Back to {cfg.label}
          </Link>
          <div className="flex items-center gap-4 min-w-0">
            {prevSibling && (
              <Link href={`/library/${cfg.slug}/${prevSibling.id}`} className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 min-w-0 truncate">
                <ChevronLeft size={15} className="shrink-0" />
                <span className="truncate">{prevSibling.title}</span>
              </Link>
            )}
            {nextSibling && (
              <Link href={`/library/${cfg.slug}/${nextSibling.id}`} className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 min-w-0 truncate">
                <span className="truncate">{nextSibling.title}</span>
                <ChevronRight size={15} className="shrink-0" />
              </Link>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 items-start">
          {/* Left rail — poster + all interaction controls */}
          <div className="flex flex-col gap-3 lg:sticky lg:top-6">
            {/* Capped + centered below `lg` so the poster scales down with
                the viewport instead of stretching to the full column width
                on phones/tablets — at `lg` the two-column layout takes over
                and it reverts to filling its fixed 280px rail. */}
            <div className="relative aspect-[2/3] w-full max-w-[180px] sm:max-w-[220px] mx-auto lg:max-w-none lg:mx-0 rounded-xl overflow-hidden bg-base-raised border border-base-border shadow-lg group">
              {item.coverUrl ? (
                <Image
                  src={item.coverUrl}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 180px, (max-width: 1024px) 220px, 280px"
                  className={`object-cover transition-opacity duration-200 ${posterFading ? "opacity-0" : "opacity-100"}`}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="font-display text-4xl text-ink-faint">{cfg.drawerCode}</span>
                </div>
              )}
              {posterCandidates.length > 1 && (
                <button
                  onClick={() => setPosterPickerOpen(true)}
                  className="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/70 text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                >
                  <ImagePlus size={13} />
                  Change
                </button>
              )}
            </div>

            {/* Combined card - Status, Rating, Queue, Notes */}
            <section className="surface-card rounded-card p-4 space-y-4">
              {/* Status */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xs font-medium text-ink-soft">
                    {verbGroup === "watch" ? "Watch Status" : verbGroup === "read" ? "Read Status" : verbGroup === "play" ? "Play Status" : "Listen Status"}
                  </h2>
                  {["MOVIE", "SHOW", "ANIME", "GAME"].includes(item.type) && (
                    <button
                      onClick={handleToggleCalendar}
                      disabled={calendarSyncing}
                      title={item.calendarTrackingEnabled ? "Tracking in calendar — click to stop" : "Track upcoming releases in calendar"}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors duration-200 ${
                        item.calendarTrackingEnabled ? "bg-accent/15 text-accent-bright" : "text-ink-faint hover:bg-base-raised hover:text-ink-soft"
                      }`}
                    >
                      {item.calendarTrackingEnabled ? <CalendarCheck size={16} /> : <CalendarPlus size={16} />}
                    </button>
                  )}
                </div>
                <div className="flex border border-base-border rounded-xl overflow-hidden">
                  {STATUS_ORDER.map(({ value, icon: Icon }, i) => {
                    const selected = item.status === value;
                    return (
                      <button
                        key={value}
                        onClick={() => handleStatusChange(value)}
                        aria-pressed={selected}
                        className={`flex-1 flex flex-col items-center gap-1.5 py-3 transition-colors duration-200 ${
                          i > 0 ? "border-l border-base-border" : ""
                        } ${selected ? STATUS_ACTIVE_BG[value] : "hover:bg-base-raised"}`}
                      >
                        <Icon size={19} className={selected ? "text-white" : "text-ink-faint"} />
                        <span className={`text-xs leading-tight font-medium ${selected ? "text-white" : "text-ink-faint"}`}>
                          {STATUS_LABELS[verbGroup][value]}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {item.rewatchCount > 0 && (
                  <p className="text-xs text-ink-faint text-center mt-3">
                    {REWATCH_LABEL[verbGroup].pastPlural} {item.rewatchCount + 1}×
                  </p>
                )}
              </div>

              {/* Rating & Favorite — only meaningful once something is
                  actually finished, so both stay hidden until then and
                  reappear automatically (no refresh needed) the moment
                  status flips to Completed, since `item` updates from the
                  same patch() response that changed the status. */}
              {item.status === "COMPLETED" && (
                <>
                  <div className="border-t border-base-border" />

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-soft">Rating</span>
                    <div className="flex items-center gap-2">
                      <RatingStars value={item.rating} onChange={(v) => patch({ rating: v }, true)} size="md" />
                      {item.rating != null && <span className="text-xs text-ink-faint w-7 text-right">{item.rating.toFixed(1)}</span>}
                    </div>
                  </div>

                  <div className="border-t border-base-border" />

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-soft">Favorite</span>
                    <button
                      onClick={() => patch({ isFavorite: !item.isFavorite }, true)}
                      aria-pressed={item.isFavorite}
                      title={item.isFavorite ? "Remove from favorites" : "Add to favorites"}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors duration-200 ${
                        item.isFavorite
                          ? "bg-danger-soft text-danger border-[rgba(229,72,77,0.4)]"
                          : "border-base-border text-ink-faint hover:bg-base-raised"
                      }`}
                    >
                      <Heart size={14} fill={item.isFavorite ? "currentColor" : "none"} />
                      <span className="text-xs font-medium">{item.isFavorite ? "Favorited" : "Add to favorites"}</span>
                    </button>
                  </div>
                </>
              )}

              <div className="border-t border-base-border" />

              {/* Queue */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-soft">Queue</span>
                <div className="flex border border-base-border rounded-lg overflow-hidden">
                  {QUEUE_PRIORITIES.map((q) => (
                    <button
                      key={q}
                      onClick={() => patch({ queuePriority: q }, true)}
                      className={`px-2.5 py-1 text-xs transition-colors duration-200 ${
                        item.queuePriority === q ? "bg-accent text-white" : "text-ink-faint hover:bg-base-raised"
                      }`}
                    >
                      {QUEUE_CONFIG[q].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-base-border" />

              {/* Notes — dashed "empty" placeholder look until focused or
                  there's actually something in it, then a normal solid-
                  border editor. Clicking anywhere in either state focuses
                  and drops the cursor into the field natively, no extra
                  click-handling needed for that part. */}
              <div>
                <span className="text-xs font-medium text-ink-soft block mb-2">Notes</span>
                <textarea
                  className={`input min-h-[80px] resize-y w-full text-sm transition-colors duration-200 ${
                    !notes && !notesFocused ? "!border-2 !border-dashed hover:!border-accent-dim" : ""
                  }`}
                  value={notes}
                  onFocus={() => setNotesFocused(true)}
                  onChange={(e) => { setNotes(e.target.value); setNotesSaved(false); }}
                  onBlur={() => { setNotesFocused(false); saveNotes(); }}
                  placeholder="Click to add notes…"
                />
                <p className="text-xs text-ink-faint mt-1">{notesSaved ? "Saved" : "Saves when you click away"}</p>
              </div>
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

            {/* Quiet secondary row. Ask Librarian / Refresh / More details
                are equally-weighted utility actions, so they share a 3-up
                grid; Delete stays on its own line, separated by a divider,
                so the destructive action reads as different in kind, not
                just in colour. */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={askLibrarian}
                className="flex flex-col items-center gap-1 py-2 rounded-lg text-ink-faint hover:bg-base-raised hover:text-ink-soft transition-colors duration-200"
                title="Ask the AI librarian (coming soon)"
              >
                <MessageCircle size={14} />
                <span className="text-xs">Librarian</span>
              </button>
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="flex flex-col items-center gap-1 py-2 rounded-lg text-ink-faint hover:bg-base-raised hover:text-ink-soft disabled:opacity-60 transition-colors duration-200"
              >
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
                <span className="text-xs">Refresh</span>
              </button>
              <button
                onClick={() => setDetailsExpanded((v) => !v)}
                className="flex flex-col items-center gap-1 py-2 rounded-lg text-ink-faint hover:bg-base-raised hover:text-ink-soft transition-colors duration-200"
              >
                <ChevronDown size={14} className={`transition-transform duration-200 ${detailsExpanded ? "rotate-180" : ""}`} />
                <span className="text-xs">Details</span>
              </button>
            </div>

            <div className="border-t border-base-border" />

            <button
              onClick={handleDelete}
              className="w-full flex items-center justify-center gap-1.5 text-xs text-ink-faint hover:text-danger transition-colors duration-200 py-1"
            >
              <Trash2 size={12} />
              Delete from library
            </button>

            {detailsExpanded && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <NumberField label={`Progress (${cfg.unitLabel})`} value={item.progress} onCommit={(v) => patch({ progress: v }, true)} />
                  <NumberField label={`Total ${cfg.unitLabel}`} value={item.totalUnits} onCommit={(v) => patch({ totalUnits: v }, true)} />
                </div>
                <div className="text-xs text-ink-faint flex flex-col gap-1">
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
            <div className="flex items-center gap-1.5 flex-wrap text-sm text-ink-faint mt-1.5">
              {item.creator && <span className="text-ink-soft">{item.creator}</span>}
              {item.creator && item.year && <span>·</span>}
              {item.year && <span>{item.year}</span>}
              {item.runtimeMinutes && (
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} />
                  {item.runtimeMinutes} min
                </span>
              )}
            </div>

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
              <RichSections
                item={item}
                data={richData}
                onOpenRelated={handleOpenRelated}
                episodeProgress={(item.episodeProgress as Record<string, number[]> | null) ?? {}}
                onEpisodeProgressChange={updateEpisodeProgress}
              />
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
                    <h2 className="text-xs font-medium tracking-wide text-ink-faint mb-2">OVERVIEW</h2>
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

      {posterPickerOpen && (
        <PosterPickerModal
          posters={posterCandidates}
          currentUrl={item.coverUrl}
          onSelect={handleSelectPoster}
          onClose={() => setPosterPickerOpen(false)}
        />
      )}

      {pendingRelated && (
        <RelatedAddDialog
          item={pendingRelated}
          busy={addingRelated}
          onConfirm={confirmAddRelated}
          onCancel={() => setPendingRelated(null)}
        />
      )}
    </div>
  );
}

function RichSections({
  item,
  data,
  onOpenRelated,
  episodeProgress,
  onEpisodeProgressChange,
}: {
  item: MediaItem;
  data: unknown;
  onOpenRelated: (ref: RelatedItemRef) => void;
  episodeProgress: Record<string, number[]>;
  onEpisodeProgressChange: (next: Record<string, number[]>, totalEpisodes: number | null) => void;
}) {
  switch (item.externalSource) {
    case "TMDB":
      return (
        <TmdbSections
          data={data as TmdbRichDetails & { animeSupplement?: AnimeSupplement | null }}
          itemId={item.id}
          itemType={item.type}
          onOpenRelated={onOpenRelated}
          episodeProgress={episodeProgress}
          onEpisodeProgressChange={onEpisodeProgressChange}
        />
      );
    case "ANILIST":
      return (
        <AniListSections
          data={data as AniListRichDetails}
          onOpenRelated={onOpenRelated}
          episodeProgress={episodeProgress}
          onEpisodeProgressChange={onEpisodeProgressChange}
        />
      );
    case "OPEN_LIBRARY":
      return <OpenLibrarySections data={data as OpenLibraryRichDetails} />;
    case "MUSICBRAINZ":
      return <MusicBrainzSections data={data as MusicBrainzRichDetails} />;
    case "RAWG":
      return <GameSections data={data as RawgRichDetails} />;
    default:
      return item.overview ? (
        <div className="mb-6">
          <h2 className="text-xs font-medium tracking-wide text-ink-faint mb-2">OVERVIEW</h2>
          <p className="text-ink-soft text-sm leading-relaxed">{item.overview}</p>
        </div>
      ) : null;
  }
}

// All poster art the current provider has on file for this item, deduped,
// current cover first — used to populate the poster picker modal. Only
// TMDB (posters array) and Open Library (per-edition covers) realistically
// have more than one; AniList/MusicBrainz just have the one cover, so the
// picker button hides itself when this resolves to a single entry.
function getPosterCandidates(item: MediaItem, richData: unknown): string[] {
  const urls: string[] = [];
  const add = (u: string | null | undefined) => {
    if (u && !urls.includes(u)) urls.push(u);
  };

  add(item.coverUrl);

  if (item.externalSource === "TMDB" && richData) {
    (richData as TmdbRichDetails).posters.forEach((p) => add(p.url));
  } else if (item.externalSource === "OPEN_LIBRARY" && richData) {
    const d = richData as OpenLibraryRichDetails;
    add(d.coverUrl);
    d.editions.forEach((e) => add(e.coverUrl));
  }

  return urls;
}

// The image used for the hero backdrop band. Movies/shows/anime use a
// real backdrop/banner from the provider; everything else (and anything
// without one) falls back to the item's own cover art, blurred — an
// ambient glow rather than no backdrop at all.
function getBackdropUrl(item: MediaItem, richData: unknown): string | null {
  if (item.externalSource === "TMDB" && richData) {
    const d = richData as TmdbRichDetails;
    return d.backdropUrl || d.backdrops[0]?.url || item.coverUrl;
  }
  if (item.externalSource === "ANILIST" && richData) {
    const d = richData as AniListRichDetails;
    return d.bannerUrl || item.coverUrl;
  }
  if (item.externalSource === "RAWG" && richData) {
    const d = richData as RawgRichDetails;
    return d.screenshots[0] || item.coverUrl;
  }
  return item.coverUrl;
}

function sourceLabel(externalSource: string | null) {
  switch (externalSource) {
    case "TMDB": return "TMDB";
    case "OPEN_LIBRARY": return "Open Library";
    case "MUSICBRAINZ": return "MusicBrainz";
    case "ANILIST": return "AniList";
    case "RAWG": return "RAWG";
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