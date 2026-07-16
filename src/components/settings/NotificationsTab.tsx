"use client";

import { useEffect, useState } from "react";
import { SectionCard, Toggle } from "./shared";

type NotificationPrefs = Record<string, boolean>;

const GROUPS: { id: string; title: string; items: { id: string; label: string; description?: string }[] }[] = [
  {
    id: "email",
    title: "Email",
    items: [
      { id: "weeklySummary", label: "Weekly summary" },
      { id: "dailyReminders", label: "Daily reminders" },
      { id: "productUpdates", label: "Product updates" },
      { id: "securityAlerts", label: "Security alerts", description: "Recommended — password and account changes." },
    ],
  },
  {
    id: "push",
    title: "Push",
    items: [
      { id: "pushReminders", label: "Reminders" },
      { id: "pushMilestones", label: "Milestone achievements" },
      { id: "pushActivity", label: "Activity updates" },
    ],
  },
  {
    id: "inApp",
    title: "In-app",
    items: [
      { id: "inAppMessages", label: "Messages" },
      { id: "inAppMentions", label: "Mentions" },
      { id: "inAppSystem", label: "System alerts" },
    ],
  },
];

const STORAGE_KEY = "mediashelf-notification-prefs";
const DEFAULTS: NotificationPrefs = Object.fromEntries(
  GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.id === "securityAlerts"]))
);

export default function NotificationsTab() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULTS);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setPrefs({ ...DEFAULTS, ...JSON.parse(stored) });
    } catch {
      // ignore corrupted storage, keep defaults
    }
  }, []);

  function set(id: string, value: boolean) {
    setPrefs((prev) => {
      const next = { ...prev, [id]: value };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // best-effort persistence only
      }
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-ink-soft text-sm leading-relaxed max-w-md">
        These preferences save locally, but MediaShelf doesn&apos;t send
        notifications yet — no email, push, or in-app delivery is wired up
        on the backend. Set them now so they&apos;re ready once that ships.
      </p>

      {GROUPS.map((group) => (
        <SectionCard key={group.id} title={group.title}>
          <div className="max-w-sm divide-y divide-base-border">
            {group.items.map((item) => (
              <Toggle
                key={item.id}
                checked={prefs[item.id]}
                onChange={(v) => set(item.id, v)}
                label={item.label}
                description={item.description}
              />
            ))}
          </div>
        </SectionCard>
      ))}
    </div>
  );
}
