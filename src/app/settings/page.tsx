"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";

type SettingsTab = "general" | "appearance" | "notifications" | "account" | "security";

const TABS: { id: SettingsTab; label: string }[] = [
  { id: "general", label: "General" },
  { id: "appearance", label: "Appearance" },
  { id: "notifications", label: "Notifications" },
  { id: "account", label: "Account" },
  { id: "security", label: "Security" },
];

export default function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>("general");

  return (
    <div className="px-6 md:px-8 py-8 max-w-3xl mx-auto">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold">Settings</h1>
      </header>

      <div className="flex flex-col sm:flex-row gap-6">
        <nav className="flex sm:flex-col gap-1 sm:w-40 shrink-0 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`text-left px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors duration-200 ${
                tab === t.id ? "bg-accent-soft text-accent-bright font-medium" : "text-ink-soft hover:bg-base-raised"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 min-w-0">
          {tab === "general" && <GeneralTab />}
          {tab === "appearance" && <AppearanceTab />}
          {tab === "notifications" && <NotificationsTab />}
          {tab === "account" && <AccountTab />}
          {tab === "security" && <SecurityTab />}
        </div>
      </div>
    </div>
  );
}

function GeneralTab() {
  const toast = useToast();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/profile").then((r) => r.json()).then((d) => setName(d.user?.name || ""));
  }, []);

  async function save() {
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setSaving(false);
    toast.push(res.ok ? "Saved" : "Couldn't save", res.ok ? "success" : "error");
  }

  return (
    <section className="surface-card rounded-card p-6">
      <h2 className="font-display text-lg font-semibold mb-4">General</h2>
      <label className="flex flex-col gap-1.5 max-w-sm">
        <span className="text-xs text-ink-soft">Display name</span>
        <div className="flex gap-2">
          <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} />
          <button onClick={save} disabled={saving} className="btn-primary">{saving ? "Saving…" : "Save"}</button>
        </div>
      </label>
    </section>
  );
}

function AppearanceTab() {
  const { theme, toggle } = useTheme();
  return (
    <section className="surface-card rounded-card p-6">
      <h2 className="font-display text-lg font-semibold mb-4">Appearance</h2>
      <div className="flex items-center justify-between max-w-sm">
        <div>
          <div className="text-sm">Theme</div>
          <div className="text-xs text-ink-faint mt-0.5">Dark is the default — switch anytime.</div>
        </div>
        <button
          onClick={toggle}
          className="btn-secondary flex items-center gap-2"
        >
          {theme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
          {theme === "dark" ? "Dark" : "Light"}
        </button>
      </div>
    </section>
  );
}

function NotificationsTab() {
  return (
    <section className="surface-card rounded-card p-6">
      <h2 className="font-display text-lg font-semibold mb-2">Notifications</h2>
      <p className="text-ink-soft text-sm leading-relaxed">
        There&apos;s no notification system wired up yet — this is a placeholder
        for things like &quot;a followed release just came out&quot; or reminders
        about items you paused partway through.
      </p>
    </section>
  );
}

function AccountTab() {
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
    <>
      <section className="surface-card rounded-card p-6 mb-6">
        <h2 className="font-display text-lg font-semibold mb-4">Account</h2>
        <div className="flex flex-col gap-1.5 max-w-sm">
          <span className="text-xs text-ink-soft">Email</span>
          <div className="input bg-base-raised text-ink-soft">{session?.user?.email}</div>
          <p className="text-[11px] text-ink-faint mt-1">
            Email changes aren&apos;t supported yet — that would need a
            verification flow, which is a reasonable next addition.
          </p>
        </div>
      </section>

      <section className="surface-card rounded-card p-6 border-danger/30">
        <h2 className="font-display text-lg font-semibold mb-1 text-danger">Delete account</h2>
        <p className="text-ink-soft text-sm leading-relaxed mb-4 max-w-md">
          Permanently deletes your account and every item, collection, and
          note you've added. This can&apos;t be undone — there&apos;s no
          recovery window.
        </p>

        {!confirming ? (
          <button onClick={() => setConfirming(true)} className="btn-secondary text-danger">
            Delete my account
          </button>
        ) : (
          <form onSubmit={handleDelete} className="flex flex-col gap-3 max-w-sm">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-ink-soft">Confirm your password to continue</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
              />
            </label>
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
      </section>
    </>
  );
}

function SecurityTab() {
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
    <>
      <section className="surface-card rounded-card p-6 mb-6">
        <h2 className="font-display text-lg font-semibold mb-1">Change password</h2>
        <p className="text-ink-faint text-sm mb-5">
          Changing your password signs you out on every other device.
        </p>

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
      </section>

      <section className="surface-card rounded-card p-6">
        <h2 className="font-display text-lg font-semibold mb-1">Session security</h2>
        <p className="text-ink-soft text-sm leading-relaxed">
          Sessions are stateless JWTs tied to a per-account security stamp.
          Changing your password rotates that stamp and invalidates every
          session immediately — including this one, which is why you&apos;ll
          be asked to sign in again after updating it.
        </p>
      </section>
    </>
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
