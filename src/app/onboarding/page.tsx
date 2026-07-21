"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { MEDIA_TYPES, MEDIA_CONFIG } from "@/lib/mediaConfig";
import type { MediaType } from "@prisma/client";

const STEPS = ["Favorite types", "Calendar", "Notifications", "Done"] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { update } = useSession();
  const [step, setStep] = useState(0);
  const [favoriteTypes, setFavoriteTypes] = useState<MediaType[]>([]);
  const [calendarDefault, setCalendarDefault] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [saving, setSaving] = useState(false);

  function toggleType(t: MediaType) {
    setFavoriteTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function finish() {
    setSaving(true);
    await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favoriteTypes, calendarDefault, notifications }),
    });
    await update();
    router.push("/");
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-lg">
        <div className="flex gap-1.5 mb-8">
          {STEPS.map((_, i) => (
            <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-accent" : "bg-base-raised"}`} />
          ))}
        </div>

        {step === 0 && (
          <div>
            <h1 className="font-display text-2xl font-semibold mb-1">What do you want to track?</h1>
            <p className="text-ink-faint text-sm mb-6">Pick as many as you like — you can change this anytime.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {MEDIA_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => toggleType(t)}
                  className={`py-3 rounded-lg border text-sm font-medium transition-colors duration-200 ${
                    favoriteTypes.includes(t) ? "border-accent bg-accent/10 text-accent-bright" : "border-base-border text-ink-faint hover:border-accent-dim"
                  }`}
                >
                  {MEDIA_CONFIG[t].label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <h1 className="font-display text-2xl font-semibold mb-1">Calendar tracking</h1>
            <p className="text-ink-faint text-sm mb-6">
              Automatically add upcoming episodes/releases to your calendar when you add something with a future release date. You can toggle this per-item anytime.
            </p>
            <div className="flex gap-2">
              {[{ v: true, l: "Yes, by default" }, { v: false, l: "No, I'll turn it on manually" }].map((o) => (
                <button
                  key={String(o.v)}
                  onClick={() => setCalendarDefault(o.v)}
                  className={`flex-1 py-3 rounded-lg border text-sm font-medium transition-colors duration-200 ${
                    calendarDefault === o.v ? "border-accent bg-accent/10 text-accent-bright" : "border-base-border text-ink-faint hover:border-accent-dim"
                  }`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="font-display text-2xl font-semibold mb-1">Notifications</h1>
            <p className="text-ink-faint text-sm mb-6">Get notified when something you're tracking is about to release.</p>
            <div className="flex gap-2">
              {[{ v: true, l: "Enable" }, { v: false, l: "Not now" }].map((o) => (
                <button
                  key={String(o.v)}
                  onClick={() => setNotifications(o.v)}
                  className={`flex-1 py-3 rounded-lg border text-sm font-medium transition-colors duration-200 ${
                    notifications === o.v ? "border-accent bg-accent/10 text-accent-bright" : "border-base-border text-ink-faint hover:border-accent-dim"
                  }`}
                >
                  {o.l}
                </button>
              ))}
            </div>
            <p className="text-ink-faint text-xs mt-4">Full setup (server URL/topic) is in Settings → Notifications.</p>
          </div>
        )}

        {step === 3 && (
          <div>
            <h1 className="font-display text-2xl font-semibold mb-1">You're all set</h1>
            <p className="text-ink-faint text-sm mb-6">Change any of this later from Settings.</p>
          </div>
        )}

        <div className="flex justify-between mt-8">
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className={`text-sm text-ink-faint hover:text-ink-soft ${step === 0 ? "invisible" : ""}`}
          >
            Back
          </button>
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep((s) => s + 1)} className="btn-primary px-6">
              Continue
            </button>
          ) : (
            <button onClick={finish} disabled={saving} className="btn-primary px-6">
              {saving ? "Saving…" : "Get started"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
