"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { MediaItem, ItemStatus, QueuePriority } from "@prisma/client";
import { ExternalLink, Trash2, ChevronDown } from "lucide-react";
import { MEDIA_CONFIG, slugToMediaType, STATUSES, STATUS_CONFIG, QUEUE_PRIORITIES, QUEUE_CONFIG } from "@/lib/mediaConfig";
import { findItLink } from "@/lib/findLinks";
import RatingStars from "@/components/RatingStars";
import { useToast } from "@/components/ToastProvider";
import { CastMember, WatchProviders } from "@/lib/providers/tmdb";

export default function ItemDetailPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const toast = useToast();
  const type = slugToMediaType(params.type);

  const [item, setItem] = useState<MediaItem | null>(null);
  const [notes, setNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notFoundState, setNotFoundState] = useState(false);
  const [cast, setCast] = useState<CastMember[]>([]);
  const [watchProviders, setWatchProviders] = useState<WatchProviders | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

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

    fetch(`/api/items/${params.id}/media-info`)
      .then((r) => r.json())
      .then((d) => {
        setCast(d.cast || []);
        setWatchProviders(d.watchProviders || null);
      });
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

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
      <div className="px-6 py-10 max-w-2xl mx-auto">
        <div className="skeleton h-8 w-2/3 mb-3" />
        <div className="skeleton h-4 w-1/3 mb-6" />
        <div className="skeleton h-24 w-full" />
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
  const metaLine = [item.creator, item.year, item.runtimeMinutes ? `${item.runtimeMinutes} min` : null]
    .filter(Boolean)
    .join(" · ");
  const hasWatchData = watchProviders && (watchProviders.stream.length > 0 || watchProviders.rentBuy.length > 0);

  return (
    <div className="px-6 py-10 max-w-2xl mx-auto">
      <Link href={`/library/${cfg.slug}`} className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 mb-8">
        ← {cfg.label}
      </Link>

      {/* 1. Header & title */}
      <div className="flex gap-5 items-start mb-6">
        {item.coverUrl && (
          <div className="w-20 h-28 shrink-0 rounded-lg overflow-hidden bg-base-raised relative border border-base-border">
            <Image src={item.coverUrl} alt="" fill className="object-cover" unoptimized />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold leading-tight">{item.title}</h1>
          {metaLine && <p className="text-ink-soft mt-1.5">{metaLine}</p>}
          {genreTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {genreTags.map((g) => (
                <span key={g} className="text-xs px-2.5 py-1 rounded-full bg-base-raised text-ink-soft border border-base-border">
                  {g}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Plot synopsis */}
      {item.overview && (
        <p className="text-ink-soft text-sm leading-relaxed mb-8">{item.overview}</p>
      )}

      {/* 3. Where to Watch */}
      {hasWatchData ? (
        <section className="surface-card rounded-card p-5 mb-8">
          <h2 className="text-sm font-medium text-ink-soft mb-4">Where to Watch</h2>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs text-ink-faint mb-2.5">Stream</h3>
              <ProviderList providers={watchProviders!.stream} />
            </div>
            <div>
              <h3 className="text-xs text-ink-faint mb-2.5">Rent or buy</h3>
              <ProviderList providers={watchProviders!.rentBuy} />
            </div>
          </div>
          {watchProviders!.link && (
            <div className="flex items-center justify-between mt-5 pt-4 border-t border-base-border">
              <a
                href={watchProviders!.link}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-accent-bright hover:underline flex items-center gap-1"
              >
                More options on JustWatch <ExternalLink size={11} />
              </a>
              <span className="text-[10px] text-ink-faint">Data by JustWatch</span>
            </div>
          )}
        </section>
      ) : (
        <section className="surface-card rounded-card p-5 mb-8">
          <h2 className="text-sm font-medium text-ink-soft mb-3">Where to Watch</h2>
          <p className="text-ink-faint text-sm mb-3">
            No streaming availability on file for this item
            {type !== "MOVIE" && type !== "SHOW" ? " yet — that's currently tracked for movies and shows." : "."}
          </p>
          <a href={link.url} target="_blank" rel="noreferrer" className="text-xs text-accent-bright hover:underline inline-flex items-center gap-1">
            {link.label} <ExternalLink size={11} />
          </a>
        </section>
      )}

      {/* 4. User interaction & status panel */}
      <section className="surface-card rounded-card p-5 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <span className="text-sm text-ink-soft">Watch Status</span>
          <select className="input" value={item.status} onChange={(e) => patch({ status: e.target.value as ItemStatus })}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
            ))}
          </select>
        </div>

        {cast.length > 0 && (
          <div>
            <span className="text-sm text-ink-soft block mb-3">Cast</span>
            <div className="flex gap-4 overflow-x-auto pb-1 -mx-1 px-1">
              {cast.map((c) => (
                <div key={c.name} className="flex flex-col items-center gap-1.5 w-16 shrink-0 text-center">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-base-raised relative border border-base-border">
                    {c.profileUrl && <Image src={c.profileUrl} alt="" fill className="object-cover" unoptimized />}
                  </div>
                  <span className="text-[10px] text-ink-faint leading-tight line-clamp-2">{c.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="text-sm text-ink-soft">Rating</span>
          <RatingStars value={item.rating} onChange={(v) => patch({ rating: v }, true)} size="md" />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-ink-soft">Queue</span>
          <div className="flex border border-base-border rounded-lg overflow-hidden">
            {QUEUE_PRIORITIES.map((q) => (
              <button
                key={q}
                onClick={() => patch({ queuePriority: q }, true)}
                className={`px-3 py-1.5 text-xs transition-colors duration-200 ${
                  item.queuePriority === q
                    ? "bg-accent text-white"
                    : "text-ink-faint hover:bg-base-raised"
                }`}
              >
                {QUEUE_CONFIG[q].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-sm text-ink-soft block mb-2">Notes</span>
          <textarea
            className="input min-h-[90px] resize-y w-full"
            value={notes}
            onChange={(e) => { setNotes(e.target.value); setNotesSaved(false); }}
            onBlur={saveNotes}
            placeholder="Add notes..."
          />
          <p className="text-[11px] text-ink-faint mt-1">{notesSaved ? "Saved" : "Saves when you click away"}</p>
        </div>
      </section>

      {/* Secondary details — progress, source, delete. Kept, just de-emphasized
          relative to the panel above, which is what the redesign asked for. */}
      <div className="mt-6">
        <button
          onClick={() => setDetailsExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-xs text-ink-faint hover:text-ink-soft"
        >
          <ChevronDown size={13} className={`transition-transform duration-200 ${detailsExpanded ? "rotate-180" : ""}`} />
          More details
        </button>

        {detailsExpanded && (
          <div className="mt-4 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4 max-w-sm">
              <NumberField label={`Progress (${cfg.unitLabel})`} value={item.progress} onCommit={(v) => patch({ progress: v }, true)} />
              <NumberField label={`Total ${cfg.unitLabel}`} value={item.totalUnits} onCommit={(v) => patch({ totalUnits: v }, true)} />
            </div>
            <div className="text-xs text-ink-faint flex flex-col gap-1">
              <span>Source: {item.externalSource || "Manually entered"}</span>
              <span>Added {new Date(item.createdAt).toLocaleDateString()}</span>
              <span>Updated {new Date(item.updatedAt).toLocaleDateString()}</span>
            </div>
            <button onClick={handleDelete} className="flex items-center gap-1.5 text-danger text-xs hover:underline w-fit">
              <Trash2 size={13} /> Remove from shelf
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ProviderList({ providers }: { providers: { name: string; logoUrl: string | null }[] }) {
  if (providers.length === 0) {
    return <p className="text-xs text-ink-faint">Not available</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {providers.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <div className="w-6 h-6 rounded overflow-hidden bg-base-raised shrink-0 relative">
            {p.logoUrl && <Image src={p.logoUrl} alt="" fill className="object-cover" unoptimized />}
          </div>
          <span className="text-xs text-ink-soft truncate">{p.name}</span>
        </div>
      ))}
    </div>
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
