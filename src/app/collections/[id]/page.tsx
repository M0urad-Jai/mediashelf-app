"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Plus, Trash2, X } from "lucide-react";
import { MediaItem } from "@prisma/client";
import { MEDIA_CONFIG } from "@/lib/mediaConfig";
import { useToast } from "@/components/ToastProvider";
import { useEscapeKey } from "@/lib/useEscapeKey";

type CollectionDetail = {
  id: string;
  name: string;
  items: { mediaItem: MediaItem }[];
};

export default function CollectionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerResults, setPickerResults] = useState<MediaItem[]>([]);

  useEscapeKey(() => setPickerOpen(false), pickerOpen);

  const load = useCallback(async () => {
    const res = await fetch(`/api/collections/${params.id}`);
    if (res.ok) {
      const data = await res.json();
      setCollection(data.collection);
    }
  }, [params.id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!pickerOpen) return;
    const t = setTimeout(async () => {
      const qs = new URLSearchParams({ sort: "-updatedAt" });
      if (pickerQuery.trim()) qs.set("search", pickerQuery.trim());
      const res = await fetch(`/api/items?${qs.toString()}`);
      const data = await res.json();
      setPickerResults(data.items || []);
    }, 250);
    return () => clearTimeout(t);
  }, [pickerQuery, pickerOpen]);

  async function addItem(mediaItemId: string) {
    await fetch(`/api/collections/${params.id}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaItemId }),
    });
    load();
  }

  async function removeItem(mediaItemId: string) {
    await fetch(`/api/collections/${params.id}/items/${mediaItemId}`, { method: "DELETE" });
    load();
  }

  async function handleDeleteCollection() {
    if (!collection) return;
    if (!confirm(`Delete "${collection.name}"? This won't delete the items themselves.`)) return;
    await fetch(`/api/collections/${params.id}`, { method: "DELETE" });
    toast.push("Collection deleted", "success");
    router.push("/collections");
  }

  if (!collection) {
    return <div className="px-6 md:px-8 py-8 text-ink-faint text-sm">Loading…</div>;
  }

  const inCollectionIds = new Set(collection.items.map((i) => i.mediaItem.id));

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <Link href="/collections" className="text-ink-faint text-sm hover:text-ink-soft inline-flex items-center gap-1 mb-6">
        ← Collections
      </Link>

      <header className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <h1 className="font-display text-3xl font-semibold">{collection.name}</h1>
        <div className="flex gap-2">
          <button onClick={() => setPickerOpen(true)} className="btn-primary flex items-center gap-1.5">
            <Plus size={15} /> Add items
          </button>
          <button onClick={handleDeleteCollection} className="btn-secondary text-danger flex items-center gap-1.5">
            <Trash2 size={14} /> Delete
          </button>
        </div>
      </header>

      {collection.items.length === 0 ? (
        <div className="border border-dashed border-base-border rounded-card py-16 flex flex-col items-center justify-center text-center gap-3">
          <p className="text-ink-soft">No items in this collection yet.</p>
          <button onClick={() => setPickerOpen(true)} className="btn-primary">Add your first item</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {collection.items.map(({ mediaItem }) => {
            const cfg = MEDIA_CONFIG[mediaItem.type];
            return (
              <div key={mediaItem.id} className="poster-card group relative">
                <Link href={`/library/${cfg.slug}/${mediaItem.id}`} className="flex flex-col">
                  <div className="relative aspect-[2/3] bg-base-raised">
                    {mediaItem.coverUrl ? (
                      <Image
                        src={mediaItem.coverUrl}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-ink-faint font-display text-2xl">
                        {cfg.drawerCode}
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <div className="text-sm font-medium truncate">{mediaItem.title}</div>
                    <div className="text-xs text-ink-faint">{cfg.label}</div>
                  </div>
                </Link>
                <button
                  onClick={() => removeItem(mediaItem.id)}
                  className="absolute top-2 left-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-white hover:bg-danger"
                  aria-label="Remove from collection"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {pickerOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={() => setPickerOpen(false)}>
          <div className="surface-card rounded-card w-full max-w-md max-h-[75vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-base-border">
              <h2 className="font-display text-lg font-semibold">Add to {collection.name}</h2>
              <button onClick={() => setPickerOpen(false)} className="text-ink-faint hover:text-ink"><X size={16} /></button>
            </div>
            <div className="px-5 pt-3">
              <input className="input w-full" placeholder="Search your library…" value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} autoFocus />
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3 flex flex-col gap-1">
              {pickerResults.map((item) => {
                const already = inCollectionIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => !already && addItem(item.id)}
                    disabled={already}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-base-raised text-left disabled:opacity-50 transition-colors duration-200"
                  >
                    <div className="w-8 h-11 shrink-0 rounded overflow-hidden bg-base-raised relative">
                      {item.coverUrl && <Image src={item.coverUrl} alt="" fill sizes="32px" className="object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm truncate">{item.title}</div>
                    </div>
                    {already && <span className="text-[11px] text-ink-faint">Added</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
