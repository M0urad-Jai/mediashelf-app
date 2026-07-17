"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { User as UserIcon } from "lucide-react";
import { useUserProfile } from "@/components/UserProfileProvider";
import { MEDIA_CONFIG, MEDIA_TYPES } from "@/lib/mediaConfig";
import { MediaType } from "@prisma/client";
import { User as UserIcon } from "lucide-react";

type ProfileUser = { 
  id: string; 
  email: string; 
  name: string | null; 
  createdAt: string;
  avatarUrl: string | null;
};
type Stats = {
  byType: Record<MediaType, number>;
  total: number;
  averageRating: number | null;
  topGenres: { genre: string; count: number }[];
};

export default function ProfilePage() {
  // Same shared context the Settings → Profile tab reads and writes
  // through, so a change made there (photo, display name) shows up here
  // immediately with no extra fetch or page reload needed.
  const { profile, loading, updateProfile } = useUserProfile();
  const [stats, setStats] = useState<Stats | null>(null);
  const [name, setName] = useState("");
  const [nameDirty, setNameDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then(setStats);
  }, []);

  if (!nameDirty && profile && name !== (profile.name ?? "")) {
    setName(profile.name ?? "");
  }

  async function saveName() {
    setSaving(true);
    try {
      await updateProfile({ name });
      setNameDirty(false);
    } finally {
      setSaving(false);
    }
  }

  if (loading || !profile) return <div className="px-6 md:px-8 py-8 text-ink-faint text-sm">Loading…</div>;

  return (
    <div className="px-6 md:px-8 py-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-16 h-16 rounded-full bg-accent-gradient flex items-center justify-center overflow-hidden shrink-0">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : profile.name || profile.email ? (
            <span className="text-2xl font-semibold text-white">
              {(profile.name || profile.email).slice(0, 1).toUpperCase()}
            </span>
          ) : (
            <UserIcon size={28} className="text-white" />
          )}
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold">{profile.name || "Unnamed"}</h1>
          <p className="text-ink-faint text-sm">{profile.email}</p>
          <p className="text-ink-faint text-xs mt-0.5">
            Member since {new Date(profile.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
          </p>
        </div>
      </div>

      <div className="surface-card rounded-card p-5 mb-6">
        <h2 className="text-sm font-medium text-ink-soft mb-3">Display name</h2>
        <div className="flex gap-2 max-w-sm">
          <input
            className="input flex-1"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setNameDirty(true);
            }}
            placeholder="Your name"
          />
          <button onClick={saveName} disabled={saving} className="btn-primary">{saving ? "Saving…" : "Save"}</button>
        </div>
        <p className="text-ink-faint text-xs mt-2">
          For your profile photo, head to Settings → Profile.
        </p>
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
