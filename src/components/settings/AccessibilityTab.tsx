"use client";

import { usePreferences } from "@/components/PreferencesProvider";
import { SectionCard, Toggle } from "./shared";

export default function AccessibilityTab({ onGoToAppearance }: { onGoToAppearance: () => void }) {
  const { reduceMotion, setReduceMotion, highContrast, setHighContrast, fontSize } = usePreferences();

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Motion & contrast">
        <div className="max-w-sm divide-y divide-base-border">
          <Toggle
            checked={reduceMotion}
            onChange={setReduceMotion}
            label="Reduce motion"
            description="Turns off transitions and animations throughout the app."
          />
          <Toggle
            checked={highContrast}
            onChange={setHighContrast}
            label="High contrast"
            description="Increases border and text contrast against surfaces."
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Text size"
        description={`Currently set to "${fontSize}". Text size is shared with Appearance, so it stays consistent everywhere.`}
      >
        <button onClick={onGoToAppearance} className="btn-secondary">
          Go to Appearance → Text size
        </button>
      </SectionCard>
    </div>
  );
}
