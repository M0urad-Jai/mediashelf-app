"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { CalendarEventType, MediaType } from "@prisma/client";
import { Search, X, Trash2 } from "lucide-react";
import { CALENDAR_EVENT_CONFIG, CALENDAR_EVENT_TYPES } from "@/lib/calendarConfig";
import { MEDIA_CONFIG } from "@/lib/mediaConfig";
import { useToast } from "./ToastProvider";
import { useEscapeKey } from "@/lib/useEscapeKey";

export type CalendarEventDTO = {
  id: string;
  title: string;
  type: CalendarEventType;
  date: string;
  notes: string | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  mediaItem: { id: string; title: string; type: MediaType; coverUrl: string | null } | null;
};

type LibraryResult = { id: string; title: string; type: MediaType; coverUrl: string | null };

function toDateInputValue(d: Date) {
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60000);
  return local.toISOString().slice(0, 10);
}

export default function CalendarEventModal({
  initialDate,
  event,
  onClose,
  onSaved,
  onDeleted,
}: {
  initialDate?: Date;
  event?: CalendarEventDTO;
  onClose: () => void;
  onSaved: () => void;
  onDeleted?: () => void;
}) {
  const toast = useToast();
  const [mounted, setMounted] = useState(false);
  const [title, setTitle] = useState(event?.title ?? "");
  const [type, setType] = useState<CalendarEventType>(event?.type ?? "RELEASE");
  const [date, setDate] = useState(toDateInputValue(event ? new Date(event.date) : initialDate ?? new Date()));
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [season, setSeason] = useState(event?.seasonNumber != null ? String(event.seasonNumber) : "");
  const [episode, setEpisode] = useState(event?.episodeNumber != null ? String(event.episodeNumber) : "");
  const [linkedItem, setLinkedItem] = useState<LibraryResult | null>(event?.mediaItem ?? null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LibraryResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEscapeKey(onClose, true);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/items?search=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.items || []);
      } catch {
        // Non-critical — linking is optional.
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  function selectItem(item: LibraryResult) {
    setLinkedItem(item);
    if (!title.trim()) setTitle(item.title);
    setQuery("");
    setResults([]);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        type,
        date,
        notes: notes.trim() || null,
        mediaItemId: linkedItem?.id ?? null,
        seasonNumber: type === "EPISODE" && season ? Number(season) : null,
        episodeNumber: type === "EPISODE" && episode ? Number(episode) : null,
      };
      const res = await fetch(event ? `/api/calendar/${event.id}` : "/api/calendar", {
        method: event ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        toast.push(event ? "Event updated" : "Added to calendar", "success");
        onSaved();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.push(data.error || "Couldn't save that event", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!event) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/calendar/${event.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.push("Event removed", "success");
        onDeleted?.();
      } else {
        toast.push("Couldn't remove that event", "error");
      }
    } finally {
      setDeleting(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <form
        onSubmit={handleSave}
        className="bg-[#0f0f10] border border-base-border rounded-2xl w-full max-w-[480px] max-h-[85vh] p-6 flex flex-col gap-4 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between shrink-0">
          <h2 className="font-display text-[26px] leading-tight font-bold text-white">
            {event ? "Edit Event" : "Add to Calendar"}
          </h2>
          <button type="button" onClick={onClose} className="text-ink-faint hover:text-ink-soft text-xl leading-none mt-1 transition-colors duration-200" aria-label="Close">
            ✕
          </button>
        </div>

        {/* Type tabs */}
        <div className="flex flex-wrap gap-2">
          {CALENDAR_EVENT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 ${
                t === type ? "bg-accent text-white" : "bg-base-raised text-ink-soft hover:bg-base-border hover:text-ink"
              }`}
            >
              {CALENDAR_EVENT_CONFIG[t].shortLabel}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-ink-soft">Title</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Dune: Part Three"
            autoFocus
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-ink-soft">Date</span>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        {type === "EPISODE" && (
          <div className="flex gap-3">
            <label className="flex flex-col gap-1.5 flex-1">
              <span className="text-xs text-ink-soft">Season</span>
              <input className="input" inputMode="numeric" value={season} onChange={(e) => setSeason(e.target.value)} placeholder="1" />
            </label>
            <label className="flex flex-col gap-1.5 flex-1">
              <span className="text-xs text-ink-soft">Episode</span>
              <input className="input" inputMode="numeric" value={episode} onChange={(e) => setEpisode(e.target.value)} placeholder="1" />
            </label>
          </div>
        )}

        {/* Link to a library item */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-ink-soft">Link a library item (optional)</span>
          {linkedItem ? (
            <div className="flex items-center gap-3 p-2 rounded-lg bg-base-raised">
              <div className="w-8 h-11 shrink-0 rounded overflow-hidden bg-base-border relative">
                {linkedItem.coverUrl && <Image src={linkedItem.coverUrl} alt="" fill sizes="32px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{linkedItem.title}</div>
                <div className="text-xs text-ink-faint">{MEDIA_CONFIG[linkedItem.type].label}</div>
              </div>
              <button type="button" onClick={() => setLinkedItem(null)} className="text-ink-faint hover:text-ink-soft" aria-label="Unlink">
                <X size={16} />
              </button>
            </div>
          ) : (
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input
                className="input pl-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search your library…"
              />
              {query.trim() !== "" && (
                <div className="absolute z-10 mt-1 w-full max-h-52 overflow-y-auto surface-card rounded-lg shadow-card p-1">
                  {searching && <p className="text-ink-faint text-xs px-2 py-2">Searching…</p>}
                  {!searching && results.length === 0 && (
                    <p className="text-ink-faint text-xs px-2 py-2">No matches.</p>
                  )}
                  {results.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => selectItem(r)}
                      className="w-full flex items-center gap-2 p-1.5 rounded-md hover:bg-base-raised text-left"
                    >
                      <div className="w-7 h-10 shrink-0 rounded overflow-hidden bg-base-raised relative">
                        {r.coverUrl && <Image src={r.coverUrl} alt="" fill sizes="28px" className="object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate">{r.title}</div>
                        <div className="text-[10px] text-ink-faint">{MEDIA_CONFIG[r.type].label}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-ink-soft">Notes (optional)</span>
          <textarea
            className="input min-h-[70px] resize-none"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything worth remembering…"
          />
        </label>

        <div className="flex items-center justify-between pt-2 mt-1 border-t border-base-border shrink-0">
          {event ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1.5 text-sm text-danger hover:text-danger/80 transition-colors duration-200"
            >
              <Trash2 size={14} /> {deleting ? "Removing…" : "Remove"}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving || !title.trim()} className="btn-primary">
              {saving ? "Saving…" : event ? "Save changes" : "Add event"}
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
}
