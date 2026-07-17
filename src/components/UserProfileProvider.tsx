"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";

export type UserProfile = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  createdAt: string;
};

type ProfilePatch = { name?: string | null; avatarUrl?: string | null };

type UserProfileContextValue = {
  profile: UserProfile | null;
  loading: boolean;
  /** Re-fetches from /api/profile. Rarely needed — updateProfile already keeps state current. */
  refresh: () => Promise<void>;
  /** PATCHes /api/profile and updates the shared profile everywhere it's consumed. Throws on failure. */
  updateProfile: (patch: ProfilePatch) => Promise<UserProfile>;
};

const UserProfileContext = createContext<UserProfileContextValue | null>(null);

/**
 * Single source of truth for the signed-in user's profile (name, avatar,
 * etc). Everything that displays or edits this data — the settings
 * Profile tab, the /profile page, the header's account menu — reads from
 * and writes through this context instead of each independently fetching
 * /api/profile and reconciling changes via ad-hoc events. One fetch on
 * mount, one place to PATCH, every consumer re-renders from the same
 * state the instant it changes.
 */
export function UserProfileProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (status !== "authenticated") {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/profile");
      if (!res.ok) throw new Error("Failed to load profile");
      const data = await res.json();
      setProfile(data.user ?? null);
    } catch {
      // Leave whatever profile state we already had rather than blanking
      // it out on a transient network hiccup.
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const updateProfile = useCallback(async (patch: ProfilePatch): Promise<UserProfile> => {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Couldn't update profile.");
    setProfile(data.user);
    return data.user as UserProfile;
  }, []);

  const value = useMemo(
    () => ({ profile, loading, refresh, updateProfile }),
    [profile, loading, refresh, updateProfile]
  );

  return <UserProfileContext.Provider value={value}>{children}</UserProfileContext.Provider>;
}

export function useUserProfile(): UserProfileContextValue {
  const ctx = useContext(UserProfileContext);
  if (!ctx) throw new Error("useUserProfile must be used within a UserProfileProvider");
  return ctx;
}
