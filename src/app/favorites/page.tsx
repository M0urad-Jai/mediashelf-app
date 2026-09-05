"use client";

import { useEffect, useState, useCallback } from "react";
import { MediaItem, MediaType, ItemStatus } from "@prisma/client";
import { LayoutGrid, List, Heart } from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES, STATUSES, STATUS_CONFIG } from "@/lib/mediaConfig";
import ItemCard from "@/components/ItemCard";

// Same filter/search/sort/view UI as the main library page (see
// src/app/library/page.tsx) — just always scoped to this user's own
// favorited items via the `favorite=1` query param on GET /api/items.
// Favoriting itself is per-item (MediaItem.isFavorite), and every
// MediaItem already belongs to exactly one user, so this list can never
// show anyone else's favorites.
export default function FavoritesPage() {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [typeFilter, setTypeFilter] = useState<MediaType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<ItemStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("-updatedAt");
  const [view, setView] = useState<"grid" | "list">("grid");

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ sort, favorite: "1" });
    if (typeFilter !== "ALL") qs.set("type", typeFilter);
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (search.trim()) qs.set("search", search.trim());
    const res = await fetch(`/api/items?${qs.toString()}`);
    const data = await res.json();
    setItems(data.items);
  }, [typeFilter, statusFilter, search, sort]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <header className="mb-6">
        <div className="font-mono text-[11px] tracking-widest text-ink-faint">LIBRARY</div>
        <h1 className="font-display text-3xl font-semibold mt-1 flex items-center gap-2.5">
          <Heart size={26} className="text-danger" fill="currentColor" />
          Favorites
        </h1>
      </header>

      <div className="flex flex-wrap gap-2 mb-4">
        <Chip active={typeFilter === "ALL"} onClick={() => setTypeFilter("ALL")}>All</Chip>
        {MEDIA_TYPES.map((t) => (
          <Chip key={t} active={typeFilter === t} onClick={() => setTypeFilter(t)}>
            {MEDIA_CONFIG[t].label}
          </Chip>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <input
          className="input flex-1 min-w-[180px]"
          placeholder="Search your favorites…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as ItemStatus | "ALL")}>
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
          ))}
        </select>
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="-updatedAt">Recently updated</option>
          <option value="-createdAt">Recently added</option>
          <option value="title">Title A–Z</option>
          <option value="-rating">Highest rated</option>
          <option value="-year">Newest release</option>
        </select>
        <div className="flex border border-base-border rounded-lg overflow-hidden ml-auto">
          <button onClick={() => setView("grid")} className={`p-2 ${view === "grid" ? "bg-accent-soft text-accent-bright" : "text-ink-faint hover:bg-base-raised"}`} aria-label="Grid view">
            <LayoutGrid size={16} />
          </button>
          <button onClick={() => setView("list")} className={`p-2 ${view === "list" ? "bg-accent-soft text-accent-bright" : "text-ink-faint hover:bg-base-raised"}`} aria-label="List view">
            <List size={16} />
          </button>
        </div>
      </div>

      {items === null ? (
        <p className="text-ink-faint text-sm">Loading…</p>
      ) : items.length === 0 ? (
        <div className="border border-dashed border-base-border rounded-card py-16 flex flex-col items-center justify-center text-center gap-3">
          <Heart size={28} className="text-ink-faint" />
          <p className="font-display text-lg text-ink-soft">No favorites yet.</p>
          <p className="text-sm text-ink-faint max-w-xs">
            Once something's marked Completed, open it and hit the favorite button to see it here.
          </p>
        </div>
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {items.map((item) => <ItemCard key={item.id} item={item} onDeleted={load} />)}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-base-border">
          {items.map((item) => <ItemCard key={item.id} item={item} view="list" onDeleted={load} />)}
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors duration-200 ${
        active ? "bg-accent text-white border-accent" : "border-base-border text-ink-soft hover:bg-base-raised"
      }`}
    >
      {children}
    </button>
  );
}
