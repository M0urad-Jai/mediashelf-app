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

  const sizeIndex = Math.max(0, FONT_SIZES.findIndex((f) => f.id === fontSize));
  const percent = (sizeIndex / (FONT_SIZES.length - 1)) * 100;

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
        <div className="max-w-sm">
          <input
            type="range"
            min={0}
            max={FONT_SIZES.length - 1}
            step={1}
            value={sizeIndex}
            onChange={(e) => setFontSize(FONT_SIZES[Number(e.target.value)].id)}
            className="range-slider w-full"
            style={{
              background: `linear-gradient(to right, rgb(var(--accent-rgb)) 0%, rgb(var(--accent-rgb)) ${percent}%, rgb(var(--slider-track-rgb)) ${percent}%, rgb(var(--slider-track-rgb)) 100%)`,
            }}
            aria-label="Text size"
          />
          <div className="flex justify-between mt-2.5">
            {FONT_SIZES.map((f) => (
              <button
                key={f.id}
                onClick={() => setFontSize(f.id)}
                className={`text-xs transition-colors duration-200 ${
                  fontSize === f.id ? "text-accent-bright font-medium" : "text-ink-faint hover:text-ink-soft"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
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