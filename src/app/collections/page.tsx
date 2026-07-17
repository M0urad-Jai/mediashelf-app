"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { FolderHeart, Plus } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useEscapeKey } from "@/lib/useEscapeKey";

type CollectionWithItems = {
  id: string;
  name: string;
  items: { mediaItem: { coverUrl: string | null } }[];
};

export default function CollectionsPage() {
  const toast = useToast();
  const [collections, setCollections] = useState<CollectionWithItems[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  useEscapeKey(() => setCreating(false), creating);

  async function load() {
    const res = await fetch("/api/collections");
    const data = await res.json();
    setCollections(data.collections);
  }

  useEffect(() => { load(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const res = await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (res.ok) {
      toast.push(`Created "${name.trim()}"`, "success");
      setName("");
      setCreating(false);
      load();
    } else {
      toast.push("Couldn't create that collection", "error");
    }
  }

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <header className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <div className="font-mono text-[10px] tracking-widest text-ink-faint">CURATED</div>
          <h1 className="font-display text-3xl font-semibold mt-1">Collections</h1>
        </div>
        <button onClick={() => setCreating(true)} className="btn-primary flex items-center gap-1.5">
          <Plus size={15} /> New collection
        </button>
      </header>

      {creating && (
        <form onSubmit={handleCreate} className="surface-card rounded-card p-4 mb-6 flex gap-3 items-end max-w-md">
          <label className="flex flex-col gap-1.5 flex-1">
            <span className="text-xs text-ink-soft">Collection name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Best Sci-Fi" autoFocus />
          </label>
          <button type="submit" className="btn-primary">Create</button>
          <button type="button" onClick={() => setCreating(false)} className="btn-secondary">Cancel</button>
        </form>
      )}

      {collections === null ? (
        <p className="text-ink-faint text-sm">Loading…</p>
      ) : collections.length === 0 ? (
        <div className="border border-dashed border-base-border rounded-card py-16 flex flex-col items-center justify-center text-center gap-3">
          <FolderHeart size={28} className="text-ink-faint" />
          <p className="font-display text-lg text-ink-soft">No collections yet.</p>
          <p className="text-sm text-ink-faint max-w-xs">
            Group items into lists like &quot;Favorites&quot; or &quot;To Read in 2027&quot;.
          </p>
          <button onClick={() => setCreating(true)} className="btn-primary mt-1">Create one</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {collections.map((c) => (
            <Link key={c.id} href={`/collections/${c.id}`} className="surface-card rounded-card p-4 hover:border-accent-dim transition-colors duration-200">
              <div className="flex -space-x-3 mb-3">
                {c.items.slice(0, 4).map((it, i) => (
                  <div key={i} className="w-10 h-14 rounded-md overflow-hidden bg-base-raised border-2 border-base-surface relative">
                    {it.mediaItem.coverUrl && <Image src={it.mediaItem.coverUrl} alt="" fill sizes="40px" className="object-cover" />}
                  </div>
                ))}
                {c.items.length === 0 && (
                  <div className="w-10 h-14 rounded-md bg-base-raised flex items-center justify-center text-ink-faint">
                    <FolderHeart size={14} />
                  </div>
                )}
              </div>
              <div className="font-medium text-sm">{c.name}</div>
              <div className="text-xs text-ink-faint mt-0.5">
                {c.items.length} item{c.items.length === 1 ? "" : "s"}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
