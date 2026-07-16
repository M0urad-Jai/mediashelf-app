"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import { MediaType } from "@prisma/client";

type ProfileUser = { id: string; email: string; name: string | null; createdAt: string };
type Stats = {
  byType: Record<MediaType, number>;
  total: number;
  averageRating: number | null;
  topGenres: { genre: string; count: number }[];
};

export default function ProfilePage() {
  const { update } = useSession();
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/profile").then((r) => r.json()).then((d) => {
      setUser(d.user);
      setName(d.user?.name || "");
    });
    fetch("/api/stats").then((r) => r.json()).then(setStats);
  }, []);

  async function saveName() {
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
      await update({ name: data.user.name });
    }
    setSaving(false);
  }

  if (!user) return <div className="px-6 md:px-8 py-8 text-ink-faint text-sm">Loading…</div>;

  return (
    <div className="px-6 md:px-8 py-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 rounded-full bg-accent-gradient flex items-center justify-center text-2xl font-semibold text-white">
          {(user.name || user.email).slice(0, 1).toUpperCase()}
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold">{user.name || "Unnamed"}</h1>
          <p className="text-ink-faint text-sm">{user.email}</p>
          <p className="text-ink-faint text-xs mt-0.5">
            Member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </p>
        </div>
      </div>

      <div className="surface-card rounded-card p-5 mb-6">
        <h2 className="text-sm font-medium text-ink-soft mb-3">Display name</h2>
        <div className="flex gap-2 max-w-sm">
          <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          <button onClick={saveName} disabled={saving} className="btn-primary">{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>

      {stats && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
            <div className="surface-card rounded-card p-4">
              <div className="font-display text-2xl font-semibold">{stats.total}</div>
              <div className="text-xs text-ink-faint mt-1">Total items</div>
            </div>
            <div className="surface-card rounded-card p-4">
              <div className="font-display text-2xl font-semibold">{stats.averageRating ?? "—"}</div>
              <div className="text-xs text-ink-faint mt-1">Average rating</div>
            </div>
            <div className="surface-card rounded-card p-4">
              <div className="font-display text-2xl font-semibold">{stats.topGenres[0]?.genre ?? "—"}</div>
              <div className="text-xs text-ink-faint mt-1">Favorite genre</div>
            </div>
          </div>

          <div className="surface-card rounded-card p-5">
            <h2 className="text-sm font-medium text-ink-soft mb-3">By media type</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {MEDIA_TYPES.map((t) => (
                <div key={t} className="flex justify-between text-sm">
                  <span className="text-ink-faint">{MEDIA_CONFIG[t].label}</span>
                  <span>{stats.byType[t]}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
