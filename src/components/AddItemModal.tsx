"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { MediaType } from "@prisma/client";
import { Search, Check, BookOpen, Film, Disc3, Tv, Sparkles, BookMarked, Gamepad2 } from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import { ExternalResult } from "@/lib/providers/types";
import { quickAddItem } from "@/lib/quickAdd";
import { useToast } from "./ToastProvider";
import { useEscapeKey } from "@/lib/useEscapeKey";

const TYPE_ICON: Record<MediaType, React.ComponentType<{ size?: number; className?: string }>> = {
  BOOK: BookOpen,
  MOVIE: Film,
  ALBUM: Disc3,
  SHOW: Tv,
  ANIME: Sparkles,
  MANGA: BookMarked,
  GAME: Gamepad2,
};

export default function AddItemModal({
  type,
  onTypeChange,
  onClose,
  onAdded,
}: {
  type: MediaType;
  onTypeChange: (type: MediaType) => void;
  onClose: () => void;
  onAdded: () => void;
}) {
  const cfg = MEDIA_CONFIG[type];
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExternalResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [libraryKeys, setLibraryKeys] = useState<Set<string>>(new Set());
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);

  useEscapeKey(onClose, true);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Know which external items are already saved for this type, so search
  // results can be marked "In library" instead of re-adding a duplicate.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/items?type=${type}`);
        const data = await res.json();
        if (cancelled) return;
        const keys = new Set<string>(
          (data.items || [])
            .filter((it: { externalSource: string | null; externalId: string | null }) => it.externalSource && it.externalId)
            .map((it: { externalSource: string; externalId: string }) => `${it.externalSource}:${it.externalId}`)
        );
        setLibraryKeys(keys);
      } catch {
        // Non-critical — worst case the "in library" badge just doesn't show.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [type]);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      setSearchError(null);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(`/api/search/external?type=${type}&q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.results || []);
        if (data.error) setSearchError(data.error);
      } catch {
        setSearchError("Search failed. Try again.");
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [query, type]);

  // Switching media type starts the search over — results from one type
  // don't make sense to show once you're browsing another.
  function handleTypeChange(next: MediaType) {
    onTypeChange(next);
    setQuery("");
    setResults([]);
    setSearchError(null);
    inputRef.current?.focus();
  }

  // Clicking a search result adds it immediately — no review form, no
  // asking for year/rating/status/etc. Already-in-library results are
  // not clickable at all (see the render below), but guard here too.
  async function handleQuickAdd(r: ExternalResult) {
    if (addingId) return;
    if (libraryKeys.has(`${r.externalSource}:${r.externalId}`)) return;
    setAddingId(r.externalId);
    const ok = await quickAddItem(type, r);
    if (ok) {
      toast.push(`Added "${r.title}"`, "success");
      setLibraryKeys((keys) => new Set(keys).add(`${r.externalSource}:${r.externalId}`));
      onAdded();
    } else {
      toast.push("Couldn't add that item", "error");
      setAddingId(null);
    }
  }

  function handleImport(source: string) {
    toast.push(`${source} import isn't set up yet`, "info");
  }


  const showTmdbHint =
    (type === "MOVIE" || type === "SHOW" || type === "ANIME") && !searching && query.trim() && results.length === 0 && !searchError;

  const Icon = TYPE_ICON[type];

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        className="bg-[#0f0f10] border border-base-border rounded-2xl w-full max-w-[540px] max-h-[85vh] p-6 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between shrink-0">
          <h2 className="font-display text-[30px] leading-tight font-bold text-white">Add to Library</h2>
          <button
            onClick={onClose}
            className="text-ink-faint hover:text-ink-soft text-xl leading-none mt-1 transition-colors duration-200"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Media type tabs */}
        <div className="flex flex-wrap gap-2 mt-4 shrink-0">
          {MEDIA_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => handleTypeChange(t)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 ${
                t === type
                  ? "bg-accent text-white"
                  : "bg-base-raised text-ink-soft hover:bg-base-border hover:text-ink"
              }`}
            >
              {MEDIA_CONFIG[t].label}
            </button>
          ))}
        </div>

        {/* Search bar */}
        <div className="relative mt-4 shrink-0">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            ref={inputRef}
            className="w-full bg-base-raised border border-base-border rounded-xl pl-10 pr-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-accent"
            placeholder={`Search ${cfg.label.toLowerCase()}...`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        {/* Content area */}
        <div className="flex-1 overflow-y-auto mt-3 min-h-[180px]">
          {query.trim() === "" && (
            <div className="h-full min-h-[180px] flex flex-col items-center justify-center gap-4 py-8">
              <div className="w-20 h-20 rounded-full bg-base-raised flex items-center justify-center">
                <Icon size={30} className="text-ink-faint" />
              </div>
              <p className="text-ink-faint text-sm text-center">
                Search {cfg.label.toLowerCase()} to add
              </p>
            </div>
          )}

          {query.trim() !== "" && searching && (
            <p className="text-ink-faint text-sm mt-4 text-center">Searching…</p>
          )}

          {searchError && <p className="text-danger text-sm mt-4 text-center">{searchError}</p>}

          {showTmdbHint && (
            <p className="text-ink-faint text-sm mt-4 leading-relaxed text-center">
              No results — if this keeps happening, make sure{" "}
              <code className="text-accent-bright">TMDB_API_KEY</code> is set in your{" "}
              <code>.env</code>. Get a free one at{" "}
              <a
                href="https://www.themoviedb.org/settings/api"
                target="_blank"
                rel="noreferrer"
                className="text-accent-bright hover:underline"
              >
                themoviedb.org
              </a>
              .
            </p>
          )}

          {query.trim() !== "" && !searching && !searchError && results.length === 0 && !showTmdbHint && (
            <p className="text-ink-faint text-sm mt-4 text-center">No results found.</p>
          )}

          <div className="flex flex-col gap-2">
            {results.map((r) => {
              const isAdding = addingId === r.externalId;
              const inLibrary = libraryKeys.has(`${r.externalSource}:${r.externalId}`);
              return (
                <button
                  key={r.externalId}
                  onClick={() => handleQuickAdd(r)}
                  disabled={addingId !== null || inLibrary}
                  className={`flex items-center gap-3 p-2 rounded-lg text-left transition-colors duration-200 ${
                    inLibrary ? "opacity-60 cursor-default" : "hover:bg-base-raised disabled:opacity-60"
                  }`}
                >
                  <div className="w-10 h-14 shrink-0 bg-base-raised rounded overflow-hidden relative">
                    {r.coverUrl && <Image src={r.coverUrl} alt="" fill sizes="40px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{r.title}</div>
                    <div className="text-xs text-ink-faint truncate">
                      {[r.creator, r.year].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  {inLibrary ? (
                    <span className="flex items-center gap-1 text-xs text-accent-bright shrink-0">
                      <Check size={13} /> In library
                    </span>
                  ) : isAdding ? (
                    <span className="text-xs text-ink-faint shrink-0">Adding…</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer: import options */}
        {type === "BOOK" && (
          <div className="shrink-0 pt-4 mt-4 border-t border-base-border flex items-center gap-2 flex-wrap">
            <span className="text-sm text-ink-faint">Import from</span>
            <button
              onClick={() => handleImport("Goodreads")}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-base-raised text-ink-soft hover:bg-base-border hover:text-ink transition-colors duration-200"
            >
              Goodreads
            </button>
            <button
              onClick={() => handleImport("StoryGraph")}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-base-raised text-ink-soft hover:bg-base-border hover:text-ink transition-colors duration-200"
            >
              StoryGraph
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
