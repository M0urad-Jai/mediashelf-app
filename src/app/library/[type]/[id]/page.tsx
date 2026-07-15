"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { MediaItem, ItemStatus } from "@prisma/client";
import { MEDIA_CONFIG, slugToMediaType, STATUSES, STATUS_CONFIG } from "@/lib/mediaConfig";
import { findItLink } from "@/lib/findLinks";
import RatingStars from "@/components/RatingStars";
import StatusStamp from "@/components/StatusStamp";

export default function ItemDetailPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const type = slugToMediaType(params.type);

  const [item, setItem] = useState<MediaItem | null>(null);
  const [notes, setNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(true);
  const [loading, setLoading] = useState(true);
  const [notFoundState, setNotFoundState] = useState(false);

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
  }, [load]);

  async function patch(fields: Record<string, unknown>) {
    if (!item) return;
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    const data = await res.json();
    if (res.ok) setItem(data.item);
  }

  async function saveNotes() {
    await patch({ notes });
    setNotesSaved(true);
  }

  async function handleDelete() {
    if (!item) return;
    if (!confirm(`Remove "${item.title}" from your shelf?`)) return;
    await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    router.push(`/library/${MEDIA_CONFIG[item.type].slug}`);
  }

  if (!type) return null;
  const cfg = MEDIA_CONFIG[type];

  if (loading) {
    return <div className="px-8 py-8 text-ink-faint text-sm">Loading…</div>;
  }

  if (notFoundState || !item) {
    return (
      <div className="px-8 py-8">
        <p className="text-ink-soft">Couldn&apos;t find that item.</p>
        <Link href={`/library/${cfg.slug}`} className="text-accent-bright text-sm hover:underline">
          Back to {cfg.label.toLowerCase()}
        </Link>
      </div>
    );
  }

  const link = findItLink(item);
  const hasProgress = item.progress != null && item.totalUnits != null;

  return (
    <div className="px-8 py-8 max-w-4xl">
      <Link
        href={`/library/${cfg.slug}`}
        className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 mb-6"
      >
        ← {cfg.label}
      </Link>

      <div className="flex flex-col sm:flex-row gap-6">
        <div className="w-40 sm:w-48 shrink-0">
          <div className="aspect-[2/3] rounded-card overflow-hidden bg-base-raised relative border border-base-border">
            {item.coverUrl ? (
              <Image src={item.coverUrl} alt="" fill className="object-cover" unoptimized />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="font-display text-4xl text-ink-faint">{cfg.drawerCode}</span>
              </div>
            )}
          </div>
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            className="btn-primary w-full text-center mt-3 block"
          >
            {link.label}
          </a>
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-mono text-[10px] tracking-widest text-ink-faint">
            {cfg.label.toUpperCase()}
          </div>
          <h1 className="font-display text-3xl font-semibold mt-1">{item.title}</h1>
          {(item.creator || item.year) && (
            <p className="text-ink-soft mt-1">
              {[item.creator, item.year, item.genre].filter(Boolean).join(" · ")}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 mt-4">
            <select
              className="input"
              value={item.status}
              onChange={(e) => patch({ status: e.target.value as ItemStatus })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_CONFIG[s].label}
                </option>
              ))}
            </select>
            <RatingStars value={item.rating} onChange={(v) => patch({ rating: v })} size="md" />
          </div>

          {item.overview && (
            <p className="text-ink-soft text-sm leading-relaxed mt-5 max-w-xl">{item.overview}</p>
          )}

          <div className="grid grid-cols-2 gap-4 mt-6 max-w-sm">
            <NumberField
              label={`Progress (${cfg.unitLabel})`}
              value={item.progress}
              onCommit={(v) => patch({ progress: v })}
            />
            <NumberField
              label={`Total ${cfg.unitLabel}`}
              value={item.totalUnits}
              onCommit={(v) => patch({ totalUnits: v })}
            />
          </div>
          {hasProgress && (item.totalUnits ?? 0) > 0 && (
            <div className="max-w-sm mt-2">
              <div className="h-1.5 bg-base-raised rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent"
                  style={{
                    width: `${Math.min(100, ((item.progress ?? 0) / (item.totalUnits ?? 1)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="mt-6 max-w-xl">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-ink-soft">Notes</span>
              <textarea
                className="input min-h-[100px] resize-y"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setNotesSaved(false);
                }}
                onBlur={saveNotes}
              />
            </label>
            <p className="text-[11px] text-ink-faint mt-1">
              {notesSaved ? "Saved" : "Saves when you click away"}
            </p>
          </div>

          <button
            onClick={handleDelete}
            className="text-danger text-xs hover:underline mt-6"
          >
            Remove from shelf
          </button>
        </div>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number | null;
  onCommit: (v: number | null) => void;
}) {
  const [local, setLocal] = useState(value?.toString() ?? "");

  useEffect(() => {
    setLocal(value?.toString() ?? "");
  }, [value]);

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs text-ink-soft">{label}</span>
      <input
        className="input"
        type="number"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={() => onCommit(local === "" ? null : Number(local))}
      />
    </label>
  );
}
