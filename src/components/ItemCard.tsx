"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { MediaItem } from "@prisma/client";
import RatingStars from "./RatingStars";
import StatusStamp from "./StatusStamp";
import { MEDIA_CONFIG } from "@/lib/mediaConfig";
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
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const hasProgress = item.status === "IN_PROGRESS" && item.progress != null && item.totalUnits;
  const href = `/library/${cfg.slug}/${item.id}`;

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
        className="group flex items-center gap-4 py-2.5 px-2 -mx-2 rounded-lg hover:bg-base-raised transition-colors duration-200"
      >
        <div className="w-10 h-14 shrink-0 rounded overflow-hidden bg-base-raised relative">
          {item.coverUrl ? (
            <Image src={item.coverUrl} alt="" fill className="object-cover" unoptimized />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-ink-faint text-xs font-display">
              {cfg.drawerCode}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium truncate">{item.title}</div>
          <div className="text-xs text-ink-faint truncate">
            {[item.creator, item.year].filter(Boolean).join(" · ")}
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
    <Link href={href} className="poster-card group flex flex-col relative">
      <div className="relative aspect-[2/3] bg-base-raised overflow-hidden">
        {item.coverUrl ? (
          <Image
            src={item.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px"
            className="object-cover transition-transform duration-200 group-hover:scale-105"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="font-display text-3xl text-ink-faint">{cfg.drawerCode}</span>
          </div>
        )}
        <div className="absolute top-2 right-2">
          <StatusStamp status={item.status} />
        </div>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="absolute top-2 left-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-white hover:bg-danger"
          aria-label="Remove"
        >
          <Trash2 size={13} />
        </button>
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

      <div className="p-3 flex flex-col gap-1">
        <h3 className="font-display text-sm font-medium leading-snug text-ink line-clamp-2">
          {item.title}
        </h3>
        {item.creator && <p className="text-xs text-ink-faint truncate">{item.creator}</p>}
        <div className="flex items-center justify-between mt-1">
          <RatingStars value={item.rating} />
          {item.year && <span className="text-[11px] text-ink-faint">{item.year}</span>}
        </div>
      </div>
    </Link>
  );
}
