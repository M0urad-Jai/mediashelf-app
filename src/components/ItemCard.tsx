"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { MediaItem } from "@prisma/client";
import RatingStars from "./RatingStars";
import StatusStamp from "./StatusStamp";
import { MEDIA_CONFIG, MEDIA_ICONS } from "@/lib/mediaConfig";
import { getPrimaryStudio } from "@/lib/primaryStudio";
import { useToast } from "./ToastProvider";

export default function ItemCard({
  item,
  view = "grid",
  onDeleted,
}: {
  item: MediaItem;
  view?: "grid" | "list";
  onDeleted?: () => void;
}) {
  const cfg = MEDIA_CONFIG[item.type];
  const Icon = MEDIA_ICONS[item.type];
  const studio = getPrimaryStudio(item);
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const hasProgress = item.status === "IN_PROGRESS" && item.progress != null && item.totalUnits;
  const href = `/library/${cfg.slug}/${item.id}`;
  // Album covers are square — forcing them into the 2:3 poster box used
  // by books/movies/shows crops/zooms the art. Everything else keeps
  // the taller poster ratio.
  const coverAspect = item.type === "ALBUM" ? "aspect-square" : "aspect-[2/3]";

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Remove "${item.title}" from your shelf?`)) return;
    setDeleting(true);
    const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.push(`Removed "${item.title}"`, "success");
      onDeleted?.();
    } else {
      toast.push("Couldn't remove that item", "error");
      setDeleting(false);
    }
  }

  if (view === "list") {
    return (
      <Link
        href={href}
        className="group flex items-center gap-4 py-2.5 px-2 -mx-2 hover:bg-base-raised/50 transition-colors duration-200"
      >
        <div className="w-10 h-14 shrink-0 overflow-hidden bg-base-raised relative rounded">
          {item.coverUrl ? (
            <Image src={item.coverUrl} alt="" fill sizes="40px" className="object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-ink-faint text-xs font-display">
              {cfg.drawerCode}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium flex items-center gap-1.5 min-w-0">
            <Icon size={12} className="text-ink-faint shrink-0" />
            <span className="truncate min-w-0">{item.title}</span>
          </div>
          <div className="text-xs text-ink-faint truncate">
            {[studio, item.year].filter(Boolean).join(" · ")}
          </div>
        </div>
        <RatingStars value={item.rating} />
        <div className="w-28 shrink-0 flex justify-center"><StatusStamp status={item.status} /></div>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="opacity-0 group-hover:opacity-100 text-ink-faint hover:text-danger transition-opacity duration-200 p-1.5"
          aria-label="Remove"
        >
          <Trash2 size={14} />
        </button>
      </Link>
    );
  }

  return (
    <Link href={href} className="group flex flex-col gap-2">
      {/* Poster Image with rounded corners and contour */}
      <div className={`relative ${coverAspect} bg-base-raised overflow-hidden rounded-lg border border-white/10 transition-all duration-200 group-hover:border-white/30`}>
        {item.coverUrl ? (
          <Image
            src={item.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px"
            className="object-cover transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="font-display text-3xl text-ink-faint">{cfg.drawerCode}</span>
          </div>
        )}
        
        {/* Status Badge */}
        <div className="absolute top-2 right-2">
          <StatusStamp status={item.status} />
        </div>
        
        {/* Delete Button */}
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="absolute top-2 left-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-white hover:bg-danger"
          aria-label="Remove"
        >
          <Trash2 size={13} />
        </button>

        {/* Rating moved into the title row below — keeps the cover uncluttered
            and stops the rating chip from overlapping the progress bar. */}

        {/* Progress Bar */}
        {hasProgress && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/40">
            <div
              className="h-full bg-accent progress-fill"
              style={{
                width: `${Math.min(100, ((item.progress ?? 0) / (item.totalUnits ?? 1)) * 100)}%`,
              }}
            />
          </div>
        )}
      </div>

      {/* Information Below Poster */}
      <div className="flex flex-col gap-0.5">
        {/* Title, with a small media-type icon for quick scanning */}
        <h3 className="font-display text-sm font-medium leading-snug text-ink flex items-start gap-1.5">
          <Icon size={12} className="text-ink-faint shrink-0 mt-1" />
          <span className="line-clamp-2 min-w-0">{item.title}</span>
        </h3>

        {/* Studio/label/publisher (whichever fits the type), year, rating */}
        <div className="flex items-center gap-1.5 flex-wrap text-xs text-ink-faint">
          {studio && <span className="truncate">{studio}</span>}
          {studio && item.year && <span>·</span>}
          {item.year && <span className="shrink-0">{item.year}</span>}
          {item.rating != null && item.rating > 0 && (studio || item.year) && <span>·</span>}
          {item.rating != null && item.rating > 0 && (
            <span className="flex items-center gap-0.5 text-gold shrink-0">
              <Star size={11} fill="currentColor" />
              {item.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}