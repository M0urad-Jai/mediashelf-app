"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { SearchIcon, CheckCircle } from "lucide-react";
import { MediaItem, MediaType } from "@prisma/client";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import { ExternalResult } from "@/lib/providers/types";
import { quickAddItem } from "@/lib/quickAdd";
import { useToast } from "@/components/ToastProvider";

export default function SearchPage() {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [libraryResults, setLibraryResults] = useState<MediaItem[]>([]);
  const [externalResults, setExternalResults] = useState<Record<MediaType, ExternalResult[]>>(
    {} as Record<MediaType, ExternalResult[]>
  );
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setLibraryResults([]);
      setExternalResults({} as Record<MediaType, ExternalResult[]>);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      const [libRes, ...extRes] = await Promise.all([
        fetch(`/api/items?search=${encodeURIComponent(query)}`).then((r) => r.json()),
        ...MEDIA_TYPES.map((t) =>
          fetch(`/api/search/external?type=${t}&q=${encodeURIComponent(query)}`).then((r) => r.json())
        ),
      ]);
      setLibraryResults(libRes.items || []);
      const grouped = {} as Record<MediaType, ExternalResult[]>;
      MEDIA_TYPES.forEach((t, i) => {
        grouped[t] = (extRes[i]?.results || []).slice(0, 4);
      });
      setExternalResults(grouped);
      setLoading(false);
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const hasExternal = MEDIA_TYPES.some((t) => (externalResults[t]?.length ?? 0) > 0);

  // Check if an external result is already in the library
  function isInLibrary(title: string, type: MediaType): boolean {
    return libraryResults.some(
      (item) => item.title.toLowerCase() === title.toLowerCase() && item.type === type
    );
  }

  async function handleAdd(type: MediaType, result: ExternalResult) {
    if (addingId) return;
    setAddingId(result.externalId);
    const ok = await quickAddItem(type, result);
    if (ok) {
      toast.push(`Added "${result.title}"`, "success");
      setExternalResults((prev) => ({
        ...prev,
        [type]: prev[type].filter((r) => r.externalId !== result.externalId),
      }));
    } else {
      toast.push("Couldn't add that item", "error");
    }
    setAddingId(null);
  }

  return (
    <div className="px-6 md:px-8 py-10 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <SearchIcon size={20} className="text-ink-faint shrink-0" />
        <input
          className="input w-full py-3.5 text-base"
          placeholder="Search books, movies, albums, shows, anime, manga…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </div>

      {loading && <p className="text-ink-faint text-sm">Searching…</p>}

      {!loading && query.trim() && libraryResults.length === 0 && !hasExternal && (
        <p className="text-ink-faint text-sm">No matches found.</p>
      )}

      {libraryResults.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xs font-medium text-ink-faint tracking-wide mb-2">IN YOUR LIBRARY</h2>
          <div className="flex flex-col divide-y divide-base-border">
            {libraryResults.map((item) => {
              const cfg = MEDIA_CONFIG[item.type];
              return (
                <Link
                  key={item.id}
                  href={`/library/${cfg.slug}/${item.id}`}
                  className="flex items-center gap-3 py-2.5 hover:bg-base-raised -mx-2 px-2 rounded-lg transition-colors duration-200"
                >
                  <div className="w-9 h-12 shrink-0 rounded overflow-hidden bg-base-raised relative">
                    {item.coverUrl && <Image src={item.coverUrl} alt="" fill sizes="36px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{item.title}</div>
                    <div className="text-xs text-ink-faint">{cfg.label}</div>
                  </div>
                  <div className="flex items-center gap-1.5 text-green-500 shrink-0">
                    <CheckCircle size={14} />
                    <span className="text-xs font-medium">In Library</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {MEDIA_TYPES.map((type) => {
        const results = externalResults[type];
        if (!results || results.length === 0) return null;
        const cfg = MEDIA_CONFIG[type];
        return (
          <section key={type} className="mb-8">
            <h2 className="text-xs font-medium text-ink-faint tracking-wide mb-2">{cfg.label.toUpperCase()}</h2>
            <div className="flex flex-col gap-1">
              {results.map((r) => {
                const inLibrary = isInLibrary(r.title, type);
                return (
                  <div
                    key={r.externalId}
                    className="flex items-center gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-base-raised transition-colors duration-200"
                  >
                    <div className="w-9 h-12 shrink-0 rounded overflow-hidden bg-base-raised relative">
                      {r.coverUrl && <Image src={r.coverUrl} alt="" fill sizes="36px" className="object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{r.title}</div>
                      <div className="text-xs text-ink-faint truncate">
                        {[r.creator, r.year].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    {inLibrary ? (
                      <div className="flex items-center gap-1.5 text-green-500 shrink-0">
                        <CheckCircle size={14} />
                        <span className="text-xs font-medium">In Library</span>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAdd(type, r)}
                        disabled={addingId !== null}
                        className="btn-secondary text-xs px-3 py-1.5 shrink-0 disabled:opacity-60"
                      >
                        {addingId === r.externalId ? "Adding…" : "Add"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}