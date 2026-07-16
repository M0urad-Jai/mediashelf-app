"use client";

import { useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";
import { Field, SectionCard } from "./shared";

export default function SecurityTab() {
  return (
    <div className="flex flex-col gap-6">
      <PasswordCard />
      <SessionInfoCard />
      <DangerZoneCard />
    </div>
  );
}

function PasswordCard() {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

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

    toast.push("Password updated successfully", "success");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <SectionCard title="Change password" description="Changing your password signs you out on every other device.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 max-w-sm">
        <Field label="Current password">
          <input className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
        </Field>
        <Field label="New password">
          <input className="input" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
        </Field>
        <Field label="Confirm new password">
          <input className="input" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
        </Field>

        {error && <p className="text-danger text-sm">{error}</p>}

        <button type="submit" disabled={saving} className="btn-primary w-fit">
          {saving ? "Updating…" : "Update password"}
        </button>
      </form>
    </SectionCard>
  );
}

function SessionInfoCard() {
  return (
    <SectionCard title="Sessions & sign-in">
      <p className="text-ink-soft text-sm leading-relaxed">
        Sessions are stateless JWTs tied to a per-account security stamp —
        there's no server-side session table to list, so per-device sign-out
        and login history aren't available yet. Changing your password
        rotates that stamp and invalidates every session immediately,
        including this one.
      </p>
      <p className="text-ink-faint text-[11px] mt-3">
        Two-factor authentication isn't implemented yet — MediaShelf is a
        self-hosted, single-user app by default, so this is lower priority
        than it would be for a multi-tenant service, but it's a reasonable
        addition later.
      </p>
    </SectionCard>
  );
}

function DangerZoneCard() {
  const { data: session } = useSession();
  const toast = useToast();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDeleting(true);
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    setDeleting(false);

    if (!res.ok) {
      setError(data.error || "Couldn't delete your account.");
      return;
    }

    toast.push("Account deleted", "success");
    await signOut({ callbackUrl: "/register" });
    router.refresh();
  }

  return (
    <SectionCard
      title="Danger zone"
      danger
      description={`Permanently deletes ${session?.user?.email ? "your account (" + session.user.email + ")" : "your account"} and every item, collection, and note you've added. This can't be undone — there's no recovery window.`}
    >
      {!confirming ? (
        <button onClick={() => setConfirming(true)} className="btn-secondary text-danger">
          Delete my account
        </button>
      ) : (
        <form onSubmit={handleDelete} className="flex flex-col gap-3 max-w-sm">
          <Field label="Confirm your password to continue">
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
          </Field>
          {error && <p className="text-danger text-sm">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setConfirming(false); setPassword(""); setError(null); }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-danger text-white hover:bg-danger/90 transition-colors duration-200 disabled:opacity-60"
            >
              {deleting ? "Deleting…" : "Permanently delete"}
            </button>
          </div>
        </form>
      )}
    </SectionCard>
  );
}
