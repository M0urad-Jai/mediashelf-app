"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MediaItem, MediaType, ItemStatus } from "@prisma/client";
import { Star } from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES, MEDIA_ICONS } from "@/lib/mediaConfig";
import { useSession } from "next-auth/react";

type StatsResponse = {
  byType: Record<MediaType, number>;
  byStatus: Record<ItemStatus, number>;
  total: number;
  recent: MediaItem[];
  continueItems: MediaItem[];
  inProgressPerType: Record<MediaType, number>;
  averageRating: number | null;
};

const STATUS_LABELS: Record<ItemStatus, string> = {
  PLANNED: "Planned",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  DNF: "DNF",
};

const STATUS_COLORS: Record<ItemStatus, string> = {
  PLANNED: "text-ink-faint bg-base-raised",
  IN_PROGRESS: "text-accent-bright bg-accent/10",
  COMPLETED: "text-success bg-success/10",
  DNF: "bg-danger-soft text-danger",
};

function formatDate(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (targetDate.getTime() === today.getTime()) {
    return "Today";
  } else if (targetDate.getTime() === yesterday.getTime()) {
    return "Yesterday";
  } else {
    return targetDate.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<StatsResponse | null>(null);

  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then(setStats);
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = session?.user?.name?.split(" ")[0] || session?.user?.email?.split("@")[0];

  const inProgressLine = stats
    ? MEDIA_TYPES.map((t) => ({ type: t, count: stats.inProgressPerType[t] }))
        .filter((r) => r.count > 0)
        .map((r) => `${verbFor(r.type)} ${r.count} ${r.count === 1 ? MEDIA_CONFIG[r.type].labelSingular.toLowerCase() : MEDIA_CONFIG[r.type].label.toLowerCase()}`)
    : [];

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <header className="mb-8 flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-semibold">
            {greeting}{firstName ? `, ${firstName}` : ""}.
          </h1>
          {stats && (
            <p className="text-ink-soft text-sm mt-2">
              {inProgressLine.length > 0
                ? `You're currently ${inProgressLine.join(", ")}.`
                : "Nothing in progress right now — pick something up from your library."}
            </p>
          )}
        </div>
        {stats && stats.total > 0 && (
          <div className="shrink-0 flex items-center gap-2 mt-1.5 px-3 py-2 rounded-lg surface-card">
            <Star size={14} className="text-gold" />
            <span className="font-display text-lg font-semibold leading-none">
              {stats.averageRating ?? "—"}
            </span>
            <span className="text-xs text-ink-faint">avg</span>
          </div>
        )}
      </header>

      {/* Quick stats — only the media types the user actually has items in,
          so the row never shows "0 Books · 0 Movies · 0 Albums" filler. */}
      {stats && (() => {
        const nonEmpty = MEDIA_TYPES.filter((t) => stats.byType[t] > 0);
        if (nonEmpty.length === 0) return null;
        return (
          <section
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 mb-10"
          >
            {nonEmpty.map((type) => {
              const Icon = MEDIA_ICONS[type];
              const cfg = MEDIA_CONFIG[type];
              return (
                <Link
                  key={type}
                  href={`/library/${cfg.slug}`}
                  className="surface-card rounded-card p-4 flex flex-col gap-3 hover:border-accent-dim transition-colors duration-200"
                >
                  <Icon size={16} className="text-accent-bright" />
                  <div>
                    <div className="font-display text-2xl font-semibold leading-none">
                      {stats.byType[type]}
                    </div>
                    <div className="text-xs text-ink-faint mt-1">{cfg.label}</div>
                  </div>
                </Link>
              );
            })}
          </section>
        );
      })()}

      {/* Continue sections */}
      {stats && stats.continueItems.length > 0 && (
        <section className="mb-10">
          <h2 className="font-display text-lg font-semibold mb-3">Continue</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.continueItems.map((item) => {
              const cfg = MEDIA_CONFIG[item.type];
              const pct =
                item.progress != null && item.totalUnits
                  ? Math.min(100, (item.progress / item.totalUnits) * 100)
                  : null;
              return (
                <Link
                  key={item.id}
                  href={`/library/${cfg.slug}/${item.id}`}
                  className="surface-card rounded-card p-3 flex gap-3 hover:border-accent-dim transition-colors duration-200"
                >
                  <div className="w-14 h-20 shrink-0 rounded-lg overflow-hidden bg-base-raised relative">
                    {item.coverUrl ? (
                      <Image src={item.coverUrl} alt="" fill sizes="56px" className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-ink-faint text-lg font-display">
                        {cfg.drawerCode}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-medium truncate">{item.title}</div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[item.status]}`}>
                        {STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-xs text-ink-faint">{cfg.label}</div>
                      {pct != null && (
                        <span className="text-xs text-ink-faint shrink-0">
                          {item.progress}/{item.totalUnits} {cfg.unitLabel}
                        </span>
                      )}
                    </div>
                    {pct != null && (
                      <div className="h-1.5 bg-base-raised rounded-full overflow-hidden">
                        <div className="h-full bg-accent progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                    {pct == null && (
                      <span className="text-xs text-accent-bright">Resume</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent activity */}
      <section>
        <h2 className="font-display text-lg font-semibold mb-3">Recent Activity</h2>
        {!stats ? (
          <p className="text-ink-faint text-sm">Loading…</p>
        ) : stats.recent.length === 0 ? (
          <p className="text-ink-faint text-sm">
            Nothing catalogued yet — use the + button to add your first item.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {stats.recent.map((item) => {
              const cfg = MEDIA_CONFIG[item.type];
              return (
                <Link
                  key={item.id}
                  href={`/library/${cfg.slug}/${item.id}`}
                  className="flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-lg hover:bg-base-raised transition-colors duration-200"
                >
                  <div className="w-10 h-14 shrink-0 rounded-lg overflow-hidden bg-base-raised relative">
                    {item.coverUrl ? (
                      <Image src={item.coverUrl} alt="" fill sizes="40px" className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-ink-faint text-sm font-display">
                        {cfg.drawerCode}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-sm truncate">{item.title}</div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0 w-32">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[item.status]} text-center w-full`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                    <span className="text-xs text-ink-faint">
                      {cfg.label} · {formatDate(new Date(item.updatedAt))}
                    </span>
                    {item.rating != null && (
                      <div className="flex items-center gap-1">
                        <Star size={12} className="text-gold" />
                        <span className="text-xs font-medium text-ink">
                          {item.rating}
                        </span>
                      </div>
                    )}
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

function verbFor(type: MediaType) {
  switch (type) {
    case "BOOK": return "reading";
    case "MOVIE": return "watching";
    case "SHOW": return "watching";
    case "ANIME": return "watching";
    case "MANGA": return "reading";
    case "ALBUM": return "listening to";
    case "GAME": return "playing";
  }
}