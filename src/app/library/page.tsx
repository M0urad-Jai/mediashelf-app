"use client";

import { useEffect, useState, useCallback } from "react";
import { MediaItem, MediaType, ItemStatus } from "@prisma/client";
import { LayoutGrid, List, X } from "lucide-react";
import { MEDIA_CONFIG, MEDIA_TYPES, STATUSES, STATUS_CONFIG } from "@/lib/mediaConfig";
import ItemCard from "@/components/ItemCard";
import EmptyState from "@/components/EmptyState";

export default function AllMediaPage() {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [typeFilter, setTypeFilter] = useState<MediaType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<ItemStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("-updatedAt");
  const [view, setView] = useState<"grid" | "list">("grid");

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ sort });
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
        <div className="font-mono text-xs tracking-widest text-ink-faint">LIBRARY</div>
        <h1 className="font-display text-3xl font-semibold mt-1">All Media</h1>
      </header>

      {/* Type filter — its own row, scrollable on mobile */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Chip active={typeFilter === "ALL"} onClick={() => setTypeFilter("ALL")}>All</Chip>
        {MEDIA_TYPES.map((t) => (
          <Chip key={t} active={typeFilter === t} onClick={() => setTypeFilter(t)}>
            {MEDIA_CONFIG[t].label}
          </Chip>
        ))}
      </div>

      {/* Search + filters + view toggle — grouped in a single surface so
          the inputs read as one "find anything" control. */}
      <div className="surface-card p-2 flex flex-wrap items-center gap-2 mb-6">
        <div className="relative flex-1 min-w-[180px]">
          <input
            className="input w-full pr-8"
            placeholder="Search your library…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded text-ink-faint hover:text-ink hover:bg-base-raised"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <select className="input w-auto text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as ItemStatus | "ALL")}>
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
          ))}
        </select>
        <select className="input w-auto text-sm" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="-updatedAt">Recently updated</option>
          <option value="-createdAt">Recently added</option>
          <option value="title">Title A–Z</option>
          <option value="-rating">Highest rated</option>
          <option value="-year">Newest release</option>
        </select>
        <div className="flex border border-base-border rounded-lg overflow-hidden" role="group" aria-label="View">
          <button
            onClick={() => setView("grid")}
            aria-pressed={view === "grid"}
            className={`p-2 transition-colors ${view === "grid" ? "bg-accent-soft text-accent-bright ring-1 ring-accent/30" : "text-ink-faint hover:bg-base-raised hover:text-ink-soft"}`}
            aria-label="Grid view"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            className={`p-2 transition-colors ${view === "list" ? "bg-accent-soft text-accent-bright ring-1 ring-accent/30" : "text-ink-faint hover:bg-base-raised hover:text-ink-soft"}`}
            aria-label="List view"
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {items === null ? (
        <p className="text-ink-faint text-sm">Loading…</p>
      ) : items.length === 0 ? (
        <EmptyState label="library" />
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
