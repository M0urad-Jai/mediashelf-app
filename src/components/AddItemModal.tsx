"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { MediaType } from "@prisma/client";
import { MEDIA_CONFIG } from "@/lib/mediaConfig";
import { ExternalResult } from "@/lib/providers/types";

type Mode = "search" | "manual";

export default function AddItemModal({
  type,
  onClose,
  onAdded,
}: {
  type: MediaType;
  onClose: () => void;
  onAdded: () => void;
}) {
  const cfg = MEDIA_CONFIG[type];
  const [mode, setMode] = useState<Mode>("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExternalResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Manual-entry fallback fields
  const [manualTitle, setManualTitle] = useState("");
  const [manualCreator, setManualCreator] = useState("");

  useEffect(() => {
    if (mode !== "search") return;
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/search/external?type=${type}&q=${encodeURIComponent(query)}`
        );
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
  }, [query, type, mode]);

  async function addFromResult(result: ExternalResult) {
    setSaving(true);
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: result.title,
          creator: result.creator,
          year: result.year,
          genre: result.genre,
          coverUrl: result.coverUrl,
          overview: result.overview,
          externalSource: result.externalSource,
          externalId: result.externalId,
          externalUrl: result.externalUrl,
          status: "PLANNED",
        }),
      });
      if (!res.ok) throw new Error();
      onAdded();
    } catch {
      setSearchError("Couldn't add that item. Try again.");
      setSaving(false);
    }
  }

  async function addManually(e: React.FormEvent) {
    e.preventDefault();
    if (!manualTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: manualTitle.trim(),
          creator: manualCreator.trim() || null,
          status: "PLANNED",
        }),
      });
      if (!res.ok) throw new Error();
      onAdded();
    } catch {
      setSearchError("Couldn't add that item. Try again.");
      setSaving(false);
    }
  }

  const showTmdbHint = (type === "MOVIE" || type === "SHOW") && !searching && query.trim() && results.length === 0 && !searchError;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        className="surface-card rounded-card w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-border">
          <h2 className="font-display text-lg font-semibold">
            Add {cfg.labelSingular.toLowerCase()}
          </h2>
          <button onClick={onClose} className="text-ink-faint hover:text-ink text-sm" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="flex px-5 pt-3 gap-1">
          <TabButton active={mode === "search"} onClick={() => setMode("search")}>
            Search
          </TabButton>
          <TabButton active={mode === "manual"} onClick={() => setMode("manual")}>
            Enter manually
          </TabButton>
        </div>

        {mode === "search" ? (
          <div className="flex-1 overflow-y-auto px-5 pb-5 pt-3">
            <input
              className="input w-full"
              placeholder={`Search for a ${cfg.labelSingular.toLowerCase()}…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />

            {searching && <p className="text-ink-faint text-sm mt-4">Searching…</p>}
            {searchError && <p className="text-danger text-sm mt-4">{searchError}</p>}
            {showTmdbHint && (
              <p className="text-ink-faint text-sm mt-4 leading-relaxed">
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
                , or switch to &quot;Enter manually&quot; above.
              </p>
            )}

            <div className="flex flex-col gap-2 mt-3">
              {results.map((r) => (
                <button
                  key={r.externalId}
                  onClick={() => addFromResult(r)}
                  disabled={saving}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-base-raised text-left transition-colors disabled:opacity-50"
                >
                  <div className="w-10 h-14 shrink-0 bg-base-raised rounded overflow-hidden relative">
                    {r.coverUrl && (
                      <Image src={r.coverUrl} alt="" fill className="object-cover" unoptimized />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{r.title}</div>
                    <div className="text-xs text-ink-faint truncate">
                      {[r.creator, r.year].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={addManually} className="flex-1 overflow-y-auto px-5 pb-5 pt-3 flex flex-col gap-4">
            <Field label="Title">
              <input
                className="input"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                required
                autoFocus
              />
            </Field>
            <Field label={cfg.creatorLabel}>
              <input
                className="input"
                value={manualCreator}
                onChange={(e) => setManualCreator(e.target.value)}
              />
            </Field>
            <p className="text-xs text-ink-faint">
              You can add cover art, year, genre, and notes after — from the item&apos;s page.
            </p>
            {searchError && <p className="text-danger text-sm">{searchError}</p>}
            <button type="submit" disabled={saving} className="btn-primary w-fit">
              {saving ? "Adding…" : "Add to shelf"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-sm rounded-t-lg border-b-2 transition-colors ${
        active
          ? "border-accent text-ink"
          : "border-transparent text-ink-faint hover:text-ink-soft"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs text-ink-soft">{label}</span>
      {children}
    </label>
  );
}
