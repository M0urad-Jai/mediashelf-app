"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MediaItem, MediaType } from "@prisma/client";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import StatusStamp from "@/components/StatusStamp";
import RatingStars from "@/components/RatingStars";

type Stats = {
  byType: Record<MediaType, number>;
  total: number;
  recent: MediaItem[];
};

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then(setStats);
  }, []);

  return (
    <div className="px-8 py-8 max-w-6xl">
      <header className="mb-8">
        <div className="font-mono text-[10px] tracking-widest text-ink-faint">
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </div>
        <h1 className="font-display text-4xl font-semibold mt-1">
          Your shelf, at a glance.
        </h1>
        <p className="text-ink-soft text-sm mt-2 max-w-lg">
          {stats
            ? `${stats.total} item${stats.total === 1 ? "" : "s"} across ${MEDIA_TYPES.length} media types.`
            : "Loading your library…"}
        </p>
      </header>

      <section className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-10">
        {MEDIA_TYPES.map((type) => {
          const cfg = MEDIA_CONFIG[type];
          const count = stats?.byType[type] ?? null;
          return (
            <Link
              key={type}
              href={`/library/${cfg.slug}`}
              className="surface-card rounded-card p-4 flex flex-col gap-3 hover:border-accent-dim transition-colors"
            >
              <div className="font-display text-3xl font-semibold leading-none">
                {count ?? "—"}
              </div>
              <div className="text-sm text-ink-soft">{cfg.label}</div>
            </Link>
          );
        })}
      </section>

      <section>
        <div className="font-mono text-[10px] tracking-widest text-ink-faint mb-3">
          RECENT ACTIVITY
        </div>
        {!stats ? (
          <p className="text-ink-faint text-sm">Loading…</p>
        ) : stats.recent.length === 0 ? (
          <p className="text-ink-faint text-sm">
            Nothing catalogued yet — pick a drawer on the left and search for your first item.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-4">
            {stats.recent.map((item) => {
              const cfg = MEDIA_CONFIG[item.type];
              return (
                <Link
                  key={item.id}
                  href={`/library/${cfg.slug}/${item.id}`}
                  className="poster-card flex flex-col"
                >
                  <div className="relative aspect-[2/3] bg-base-raised">
                    {item.coverUrl ? (
                      <Image src={item.coverUrl} alt="" fill className="object-cover" unoptimized />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <span className="font-display text-2xl text-ink-faint">{cfg.drawerCode}</span>
                      </div>
                    )}
                    <div className="absolute top-1.5 right-1.5">
                      <StatusStamp status={item.status} />
                    </div>
                  </div>
                  <div className="p-2">
                    <div className="text-xs font-medium truncate">{item.title}</div>
                    <RatingStars value={item.rating} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
