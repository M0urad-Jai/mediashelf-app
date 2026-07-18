"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, notFound } from "next/navigation";
import { MediaItem, ItemStatus, MediaType } from "@prisma/client";
import { LayoutGrid, List } from "lucide-react";
import { MEDIA_CONFIG, slugToMediaType, STATUSES, STATUS_CONFIG } from "@/lib/mediaConfig";
import ItemCard from "@/components/ItemCard";
import AddItemModal from "@/components/AddItemModal";
import EmptyState from "@/components/EmptyState";

export default function LibraryTypePage() {
  const params = useParams<{ type: string }>();
  const router = useRouter();
  const type = slugToMediaType(params.type);

  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<ItemStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("-updatedAt");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [addOpen, setAddOpen] = useState(false);
  const [modalType, setModalType] = useState<MediaType | null>(null);

  const load = useCallback(async () => {
    if (!type) return;
    const qs = new URLSearchParams({ type, sort });
    if (statusFilter !== "ALL") qs.set("status", statusFilter);
    if (search.trim()) qs.set("search", search.trim());
    const res = await fetch(`/api/items?${qs.toString()}`);
    const data = await res.json();
    setItems(data.items);
  }, [type, statusFilter, search, sort]);

  useEffect(() => {
    load();
  }, [load]);

  if (!type) return notFound();
  const cfg = MEDIA_CONFIG[type];

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <header className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <div className="font-mono text-[10px] tracking-widest text-ink-faint">LIBRARY</div>
          <h1 className="font-display text-3xl font-semibold mt-1">{cfg.label}</h1>
        </div>
        <button
          onClick={() => {
            setModalType(type);
            setAddOpen(true);
          }}
          className="btn-primary"
        >
          + Add {cfg.labelSingular.toLowerCase()}
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <input
          className="input flex-1 min-w-[180px]"
          placeholder={`Search ${cfg.label.toLowerCase()}…`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ItemStatus | "ALL")}
        >
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_CONFIG[s].label}
            </option>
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
          <button
            onClick={() => setView("grid")}
            className={`p-2 ${view === "grid" ? "bg-accent-soft text-accent-bright" : "text-ink-faint hover:bg-base-raised"}`}
            aria-label="Grid view"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            onClick={() => setView("list")}
            className={`p-2 ${view === "list" ? "bg-accent-soft text-accent-bright" : "text-ink-faint hover:bg-base-raised"}`}
            aria-label="List view"
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {items === null ? (
        <SkeletonGrid />
      ) : items.length === 0 ? (
        <EmptyState
          label={cfg.label}
          onAdd={() => {
            setModalType(type);
            setAddOpen(true);
          }}
        />
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onDeleted={load} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-base-border">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} view="list" onDeleted={load} />
          ))}
        </div>
      )}

      {addOpen && modalType && (
        <AddItemModal
          type={modalType}
          onTypeChange={setModalType}
          onClose={() => setAddOpen(false)}
          onAdded={() => {
            setAddOpen(false);
            if (modalType !== type) {
              router.push(`/library/${MEDIA_CONFIG[modalType].slug}`);
              router.refresh();
            } else {
              load();
            }
          }}
        />
      )}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className="skeleton aspect-[2/3]" />
          <div className="skeleton h-3 w-3/4" />
          <div className="skeleton h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}
