"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";

export default function AccountPage() {
  const { data: session } = useSession();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError("New passwords don't match.");
      return;
    }

    setSaving(true);
    const res = await fetch("/api/account/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error || "Couldn't update your password.");
      return;
    }

    setSuccess(true);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <div className="px-8 py-8 max-w-2xl">
      <header className="mb-8">
        <h1 className="font-display text-3xl font-semibold">Account &amp; security</h1>
        <p className="text-ink-faint text-sm mt-2">{session?.user?.email}</p>
      </header>

      <section className="surface-card rounded-card p-6 mb-6">
        <h2 className="font-display text-lg font-semibold mb-1">Change password</h2>
        <p className="text-ink-faint text-sm mb-5">
          Changing your password signs you out on every other device.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-sm">
          <Field label="Current password">
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </Field>
          <Field label="New password">
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </Field>
          <Field label="Confirm new password">
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </Field>

          {error && <p className="text-danger text-sm">{error}</p>}
          {success && (
            <p className="text-accent-bright text-sm">Password updated.</p>
          )}

          <button type="submit" disabled={saving} className="btn-primary w-fit">
            {saving ? "Updating…" : "Update password"}
          </button>
        </form>
      </section>

      <section className="surface-card rounded-card p-6">
        <h2 className="font-display text-lg font-semibold mb-1">Session security</h2>
        <p className="text-ink-soft text-sm leading-relaxed">
          Sessions are stateless JWTs tied to a per-account security stamp.
          Changing your password (above) rotates that stamp and invalidates
          every session immediately — including this one, which is why
          you&apos;ll be asked to sign in again after updating it.
        </p>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs text-ink-soft">{label}</span>
      {children}
    </label>
  );
}
