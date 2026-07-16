"use client";

import { Moon, Sun, Check } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { usePreferences, ACCENT_OPTIONS, FontSize } from "@/components/PreferencesProvider";
import { SectionCard, Toggle } from "./shared";

const FONT_SIZES: { id: FontSize; label: string }[] = [
  { id: "sm", label: "Small" },
  { id: "md", label: "Default" },
  { id: "lg", label: "Large" },
  { id: "xl", label: "Extra large" },
];

export default function AppearanceTab() {
  const { theme, toggle } = useTheme();
  const { accent, setAccent, fontSize, setFontSize, compactMode, setCompactMode } = usePreferences();

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Theme">
        <div className="flex items-center justify-between max-w-sm">
          <div>
            <div className="text-sm">Color mode</div>
            <div className="text-xs text-ink-faint mt-0.5">Dark is the default — switch anytime.</div>
          </div>
          <button onClick={toggle} className="btn-secondary flex items-center gap-2">
            {theme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
            {theme === "dark" ? "Dark" : "Light"}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="Accent color" description="Used for buttons, active states, and highlights across the app.">
        <div className="flex gap-3 flex-wrap">
          {ACCENT_OPTIONS.map((option) => (
            <button
              key={option.id}
              onClick={() => setAccent(option.id)}
              title={option.label}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-200 hover:scale-105"
              style={{ backgroundColor: `rgb(${option.rgb})` }}
            >
              {accent === option.id && <Check size={16} className="text-white" strokeWidth={3} />}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Text size">
        <div className="flex gap-2 flex-wrap max-w-sm">
          {FONT_SIZES.map((f) => (
            <button
              key={f.id}
              onClick={() => setFontSize(f.id)}
              className={`px-3 py-2 rounded-lg text-sm transition-colors duration-200 ${
                fontSize === f.id ? "bg-accent-soft text-accent-bright font-medium" : "btn-secondary"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Density">
        <div className="max-w-sm">
          <Toggle
            checked={compactMode}
            onChange={setCompactMode}
            label="Compact mode"
            description="Tightens spacing on cards throughout the app."
          />
        </div>
      </SectionCard>
    </div>
  );
}
