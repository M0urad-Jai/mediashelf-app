"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { SectionCard, Toggle, Field } from "./shared";
import { useToast } from "@/components/ToastProvider";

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

type NtfySettings = {
  notifyEnabled: boolean;
  ntfyServerUrl: string | null;
  ntfyTopic: string | null;
  ntfyAuthToken: string | null;
};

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
      <NtfyCard />

      <p className="text-ink-soft text-sm leading-relaxed max-w-md">
        These preferences save locally, but MediaShelf doesn&apos;t send
        email or in-app notifications yet. Set them now so they&apos;re
        ready once that ships — calendar push notifications above are the
        one channel that&apos;s actually live.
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

function NtfyCard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [settings, setSettings] = useState<NtfySettings>({
    notifyEnabled: false,
    ntfyServerUrl: "",
    ntfyTopic: "",
    ntfyAuthToken: "",
  });

  useEffect(() => {
    fetch("/api/account/notifications")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setSettings({
            notifyEnabled: !!d.settings.notifyEnabled,
            ntfyServerUrl: d.settings.ntfyServerUrl ?? "",
            ntfyTopic: d.settings.ntfyTopic ?? "",
            ntfyAuthToken: d.settings.ntfyAuthToken ?? "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  function update<K extends keyof NtfySettings>(key: K, value: NtfySettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/account/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast.push("Notification settings saved", "success");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.push(data.error || "Couldn't save that", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    try {
      const res = await fetch("/api/account/notifications/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast.push("Test notification sent — check your ntfy app", "success");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.push(data.error || "Couldn't send that", "error");
      }
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <SectionCard title="Calendar push notifications">
        <p className="text-ink-faint text-sm">Loading…</p>
      </SectionCard>
    );
  }

  return (
    <SectionCard
      title="Calendar push notifications"
      description="Get pushed to your phone or desktop via ntfy when a release, episode, or planned re-watch on your calendar comes due. ntfy is a free, open-source push service — use ntfy.sh or your own self-hosted server."
    >
      <div className="flex items-center gap-2 mb-1">
        <BellRing size={15} className="text-ink-faint" />
        <span className="text-xs text-ink-faint">docs.ntfy.sh has setup instructions for the phone/desktop app.</span>
      </div>

      <div className="max-w-sm divide-y divide-base-border mb-4">
        <Toggle
          checked={settings.notifyEnabled}
          onChange={(v) => update("notifyEnabled", v)}
          label="Enable calendar push notifications"
        />
      </div>

      <div className="flex flex-col gap-4 max-w-sm">
        <Field label="ntfy server" hint="Leave blank to use the public ntfy.sh server.">
          <input
            className="input"
            value={settings.ntfyServerUrl ?? ""}
            onChange={(e) => update("ntfyServerUrl", e.target.value)}
            placeholder="https://ntfy.sh"
          />
        </Field>
        <Field label="Topic" hint="A unique, hard-to-guess name — anyone who knows it can see your notifications.">
          <input
            className="input"
            value={settings.ntfyTopic ?? ""}
            onChange={(e) => update("ntfyTopic", e.target.value)}
            placeholder="mediashelf-yourname-a1b2c3"
          />
        </Field>
        <Field label="Access token (optional)" hint="Only needed if your topic requires auth.">
          <input
            className="input"
            type="password"
            value={settings.ntfyAuthToken ?? ""}
            onChange={(e) => update("ntfyAuthToken", e.target.value)}
            placeholder="tk_…"
          />
        </Field>
      </div>

      <div className="flex gap-2 mt-5">
        <button onClick={handleSave} disabled={saving} className="btn-primary">
          {saving ? "Saving…" : "Save"}
        </button>
        <button onClick={handleTest} disabled={testing || !settings.ntfyTopic} className="btn-secondary">
          {testing ? "Sending…" : "Send test notification"}
        </button>
      </div>
    </SectionCard>
  );
}

