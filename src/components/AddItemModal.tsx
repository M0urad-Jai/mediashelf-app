"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { MediaType, ItemStatus } from "@prisma/client";
import { MEDIA_CONFIG, STATUSES, STATUS_CONFIG } from "@/lib/mediaConfig";
import { ExternalResult } from "@/lib/providers/types";
import RatingStars from "./RatingStars";
import { useToast } from "./ToastProvider";
import { useEscapeKey } from "@/lib/useEscapeKey";

type Step = "search" | "manual" | "review";

type FormState = {
  title: string;
  creator: string;
  year: string;
  genre: string;
  genres: string;
  runtimeMinutes: string;
  status: ItemStatus;
  rating: number | null;
  notes: string;
  progress: string;
  totalUnits: string;
  coverUrl: string | null;
  overview: string | null;
  externalSource: string | null;
  externalId: string | null;
  externalUrl: string | null;
};

const EMPTY_FORM: FormState = {
  title: "",
  creator: "",
  year: "",
  genre: "",
  genres: "",
  runtimeMinutes: "",
  status: "PLANNED",
  rating: null,
  notes: "",
  progress: "",
  totalUnits: "",
  coverUrl: null,
  overview: null,
  externalSource: null,
  externalId: null,
  externalUrl: null,
};

export default function AddItemModal({
  type,
  onClose,
  onAdded,
  initialResult,
}: {
  type: MediaType;
  onClose: () => void;
  onAdded: () => void;
  initialResult?: ExternalResult;
}) {
  const cfg = MEDIA_CONFIG[type];
  const toast = useToast();
  const [step, setStep] = useState<Step>(initialResult ? "review" : "search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ExternalResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(() =>
    initialResult
      ? {
          ...EMPTY_FORM,
          title: initialResult.title,
          creator: initialResult.creator || "",
          year: initialResult.year?.toString() || "",
          genre: initialResult.genre || "",
          coverUrl: initialResult.coverUrl,
          overview: initialResult.overview,
          externalSource: initialResult.externalSource,
          externalId: initialResult.externalId,
          externalUrl: initialResult.externalUrl,
        }
      : EMPTY_FORM
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEscapeKey(onClose, true);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  useEffect(() => {
    if (step !== "search") return;
    clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(`/api/search/external?type=${type}&q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.results || []);
        if (data.error) setSearchError(data.error);
      } catch {
        setSearchError("Search failed. Try again.");
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [query, type, step]);

  useEffect(() => {
    if (step !== "review") return;
    if ((type !== "MOVIE" && type !== "SHOW") || form.externalSource !== "TMDB" || !form.externalId) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/search/details?type=${type}&id=${form.externalId}`);
      const data = await res.json();
      if (cancelled) return;
      setForm((f) => ({
        ...f,
        genres: data.genres?.length ? data.genres.join(", ") : f.genres,
        genre: f.genre || data.genres?.[0] || "",
        runtimeMinutes: data.runtimeMinutes != null ? String(data.runtimeMinutes) : f.runtimeMinutes,
      }));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function selectResult(r: ExternalResult) {
    setForm({
      ...EMPTY_FORM,
      title: r.title,
      creator: r.creator || "",
      year: r.year?.toString() || "",
      genre: r.genre || "",
      coverUrl: r.coverUrl,
      overview: r.overview,
      externalSource: r.externalSource,
      externalId: r.externalId,
      externalUrl: r.externalUrl,
    });
    setStep("review");
  }

  function startManual() {
    setForm(EMPTY_FORM);
    setStep("review");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: form.title.trim(),
          creator: form.creator.trim() || null,
          year: form.year ? Number(form.year) : null,
          genre: form.genre.trim() || null,
          genres: form.genres.trim() || null,
          runtimeMinutes: form.runtimeMinutes ? Number(form.runtimeMinutes) : null,
          status: form.status,
          rating: form.rating,
          notes: form.notes.trim() || null,
          progress: form.progress ? Number(form.progress) : null,
          totalUnits: form.totalUnits ? Number(form.totalUnits) : null,
          coverUrl: form.coverUrl,
          overview: form.overview,
          externalSource: form.externalSource,
          externalId: form.externalId,
          externalUrl: form.externalUrl,
        }),
      });
      if (!res.ok) throw new Error();
      toast.push(`Added "${form.title.trim()}"`, "success");
      onAdded();
    } catch {
      toast.push("Couldn't add that item", "error");
      setSaving(false);
    }
  }

  const showTmdbHint =
    (type === "MOVIE" || type === "SHOW") && !searching && query.trim() && results.length === 0 && !searchError;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        className="surface-card rounded-card w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-border">
          <h2 className="font-display text-lg font-semibold">
            {step === "review" ? form.title || `Add ${cfg.labelSingular.toLowerCase()}` : `Add ${cfg.labelSingular.toLowerCase()}`}
          </h2>
          <button onClick={onClose} className="text-ink-faint hover:text-ink text-sm" aria-label="Close">
            ✕
          </button>
        </div>

        {step !== "review" && (
          <div className="flex px-5 pt-3 gap-1">
            <TabButton active={step === "search"} onClick={() => setStep("search")}>Search</TabButton>
            <TabButton active={false} onClick={startManual}>Enter manually</TabButton>
          </div>
        )}

        {step === "search" && (
          <div className="flex-1 overflow-y-auto px-5 pb-5 pt-3">
            <input
              className="input w-full"
              placeholder={`Search for a ${cfg.labelSingular.toLowerCase()}…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />

            {searching && <p className="text-ink-faint text-sm mt-4">Searching…</p>}
            {searchError && <p className="text-danger text-sm mt-4">{searchError}</p>}
            {showTmdbHint && (
              <p className="text-ink-faint text-sm mt-4 leading-relaxed">
                No results — if this keeps happening, make sure{" "}
                <code className="text-accent-bright">TMDB_API_KEY</code> is set in your{" "}
                <code>.env</code>. Get a free one at{" "}
                <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer" className="text-accent-bright hover:underline">
                  themoviedb.org
                </a>
                , or switch to &quot;Enter manually&quot; above.
              </p>
            )}

            <div className="flex flex-col gap-2 mt-3">
              {results.map((r) => (
                <button
                  key={r.externalId}
                  onClick={() => selectResult(r)}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-base-raised text-left transition-colors duration-200"
                >
                  <div className="w-10 h-14 shrink-0 bg-base-raised rounded overflow-hidden relative">
                    {r.coverUrl && <Image src={r.coverUrl} alt="" fill className="object-cover" unoptimized />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{r.title}</div>
                    <div className="text-xs text-ink-faint truncate">
                      {[r.creator, r.year].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === "review" && (
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-5 pb-5 pt-3 flex flex-col gap-4">
            {form.coverUrl && (
              <div className="flex justify-center">
                <div className="w-20 h-28 rounded-lg overflow-hidden bg-base-raised relative">
                  <Image src={form.coverUrl} alt="" fill className="object-cover" unoptimized />
                </div>
              </div>
            )}
            <Field label="Title">
              <input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} required autoFocus />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={cfg.creatorLabel}>
                <input className="input" value={form.creator} onChange={(e) => set("creator", e.target.value)} />
              </Field>
              <Field label="Year">
                <input className="input" type="number" value={form.year} onChange={(e) => set("year", e.target.value)} />
              </Field>
            </div>
            <Field label="Genre">
              <input className="input" value={form.genre} onChange={(e) => set("genre", e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Status">
                <select className="input" value={form.status} onChange={(e) => set("status", e.target.value as ItemStatus)}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Rating">
                <RatingStars value={form.rating} onChange={(v) => set("rating", v)} size="md" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label={`Progress (${cfg.unitLabel})`}>
                <input className="input" type="number" value={form.progress} onChange={(e) => set("progress", e.target.value)} />
              </Field>
              <Field label={`Total ${cfg.unitLabel}`}>
                <input className="input" type="number" value={form.totalUnits} onChange={(e) => set("totalUnits", e.target.value)} />
              </Field>
            </div>
            <Field label="Notes">
              <textarea className="input min-h-[70px] resize-y" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>

            <div className="flex items-center justify-between pt-1">
              <button type="button" onClick={() => setStep("search")} className="text-ink-faint text-sm hover:text-ink-soft">
                ← Back
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-sm rounded-t-lg border-b-2 transition-colors duration-200 ${
        active ? "border-accent text-ink" : "border-transparent text-ink-faint hover:text-ink-soft"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs text-ink-soft">{label}</span>
      {children}
    </label>
  );
}
