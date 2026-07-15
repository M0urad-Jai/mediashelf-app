import Link from "next/link";
import Image from "next/image";
import { MediaItem } from "@prisma/client";
import RatingStars from "./RatingStars";
import StatusStamp from "./StatusStamp";
import { MEDIA_CONFIG } from "@/lib/mediaConfig";

export default function ItemCard({ item }: { item: MediaItem }) {
  const cfg = MEDIA_CONFIG[item.type];
  const hasProgress =
    item.status === "IN_PROGRESS" && item.progress != null && item.totalUnits;

  return (
    <Link href={`/library/${cfg.slug}/${item.id}`} className="poster-card group flex flex-col">
      <div className="relative aspect-[2/3] bg-base-raised overflow-hidden">
        {item.coverUrl ? (
          <Image
            src={item.coverUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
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
        {hasProgress && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/40">
            <div
              className="h-full bg-accent"
              style={{
                width: `${Math.min(
                  100,
                  ((item.progress ?? 0) / (item.totalUnits ?? 1)) * 100
                )}%`,
              }}
            />
          </div>
        )}
      </div>

      <div className="p-3 flex flex-col gap-1">
        <h3 className="font-display text-sm font-medium leading-snug text-ink line-clamp-2">
          {item.title}
        </h3>
        {item.creator && (
          <p className="text-xs text-ink-faint truncate">{item.creator}</p>
        )}
        <div className="flex items-center justify-between mt-1">
          <RatingStars value={item.rating} />
          {item.year && <span className="text-[11px] text-ink-faint">{item.year}</span>}
        </div>
      </div>
    </Link>
  );
}
