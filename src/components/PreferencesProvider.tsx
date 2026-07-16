"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type FontSize = "sm" | "md" | "lg" | "xl";

export type AccentOption = {
  id: string;
  label: string;
  rgb: string; // "R G B"
  brightRgb: string;
  dimRgb: string;
};

// Kept short and curated (not a full color picker) so every option is
// guaranteed to stay legible against both the dark and light surfaces.
export const ACCENT_OPTIONS: AccentOption[] = [
  { id: "indigo", label: "Indigo", rgb: "109 124 255", brightRgb: "138 150 255", dimRgb: "76 88 196" },
  { id: "teal", label: "Teal", rgb: "69 217 184", brightRgb: "110 230 202", dimRgb: "42 150 126" },
  { id: "rose", label: "Rose", rgb: "255 93 115", brightRgb: "255 133 150", dimRgb: "196 60 79" },
  { id: "gold", label: "Gold", rgb: "246 181 69", brightRgb: "250 200 110", dimRgb: "196 140 40" },
  { id: "violet", label: "Violet", rgb: "168 121 255", brightRgb: "190 155 255", dimRgb: "122 82 196" },
];

type Preferences = {
  accent: string;
  fontSize: FontSize;
  compactMode: boolean;
  highContrast: boolean;
  reduceMotion: boolean;
};

const DEFAULT_PREFERENCES: Preferences = {
  accent: "indigo",
  fontSize: "md",
  compactMode: false,
  highContrast: false,
  reduceMotion: false,
};

type PreferencesContextType = Preferences & {
  setAccent: (id: string) => void;
  setFontSize: (size: FontSize) => void;
  setCompactMode: (on: boolean) => void;
  setHighContrast: (on: boolean) => void;
  setReduceMotion: (on: boolean) => void;
};

const PreferencesContext = createContext<PreferencesContextType | null>(null);

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error("usePreferences must be used within PreferencesProvider");
  return ctx;
}

const STORAGE_KEY = "mediashelf-preferences";

function applyToDocument(prefs: Preferences) {
  const root = document.documentElement;
  const option = ACCENT_OPTIONS.find((a) => a.id === prefs.accent) ?? ACCENT_OPTIONS[0];
  root.style.setProperty("--accent-rgb", option.rgb);
  root.style.setProperty("--accent-bright-rgb", option.brightRgb);
  root.style.setProperty("--accent-dim-rgb", option.dimRgb);
  root.setAttribute("data-font-size", prefs.fontSize);
  root.classList.toggle("compact", prefs.compactMode);
  root.classList.toggle("high-contrast", prefs.highContrast);
  root.classList.toggle("reduce-motion", prefs.reduceMotion);
}

export default function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = { ...DEFAULT_PREFERENCES, ...JSON.parse(stored) };
        setPrefs(parsed);
        applyToDocument(parsed);
        return;
      }
    } catch {
      // Corrupted or unavailable storage — fall back to defaults below.
    }
    applyToDocument(DEFAULT_PREFERENCES);
  }, []);

  function update(next: Partial<Preferences>) {
    setPrefs((prev) => {
      const merged = { ...prev, ...next };
      applyToDocument(merged);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // Best-effort only — a failed write just means the choice won't
        // persist across reloads, nothing in the current session breaks.
      }
      return merged;
    });
  }

  return (
    <PreferencesContext.Provider
      value={{
        ...prefs,
        setAccent: (id) => update({ accent: id }),
        setFontSize: (fontSize) => update({ fontSize }),
        setCompactMode: (compactMode) => update({ compactMode }),
        setHighContrast: (highContrast) => update({ highContrast }),
        setReduceMotion: (reduceMotion) => update({ reduceMotion }),
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}
