"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Copy, Check, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { Field, SectionCard } from "./shared";

export default function SecurityTab() {
  return (
    <div className="flex flex-col gap-6">
      <PasswordCard />
      <TwoFactorCard />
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

type TwoFaStatus = { enabled: boolean; remainingBackupCodes: number };
type SetupState = { secret: string; otpauthUri: string; qrCodeDataUrl: string };

function TwoFactorCard() {
  const toast = useToast();
  const [status, setStatus] = useState<TwoFaStatus | null>(null);
  const [loading, setLoading] = useState(true);

  // Enrollment flow (disabled -> setting up -> just enabled with codes to save)
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [settingUp, setSettingUp] = useState(false);
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [freshBackupCodes, setFreshBackupCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Management flow, once already enabled
  const [managing, setManaging] = useState<"regenerate" | "disable" | null>(null);
  const [managePassword, setManagePassword] = useState("");
  const [manageBusy, setManageBusy] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);

  function loadStatus() {
    return fetch("/api/account/2fa")
      .then((r) => r.json())
      .then((d) => setStatus({ enabled: !!d.enabled, remainingBackupCodes: d.remainingBackupCodes || 0 }))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function startSetup() {
    setError(null);
    setSettingUp(true);
    const res = await fetch("/api/account/2fa/setup", { method: "POST" });
    const data = await res.json();
    setSettingUp(false);
    if (!res.ok) {
      setError(data.error || "Couldn't start setup.");
      return;
    }
    setSetup(data);
  }

  function cancelSetup() {
    setSetup(null);
    setCode("");
    setError(null);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setVerifying(true);
    const res = await fetch("/api/account/2fa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    setVerifying(false);

    if (!res.ok) {
      setError(data.error || "Couldn't verify that code.");
      return;
    }

    setSetup(null);
    setCode("");
    setFreshBackupCodes(data.backupCodes);
    toast.push("Two-factor authentication is on", "success");
    loadStatus();
  }

  function finishBackupCodeReveal() {
    setFreshBackupCodes(null);
  }

  async function handleManage(e: React.FormEvent) {
    e.preventDefault();
    setManageError(null);
    setManageBusy(true);

    const endpoint = managing === "disable" ? "/api/account/2fa/disable" : "/api/account/2fa/backup-codes";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: managePassword }),
    });
    const data = await res.json();
    setManageBusy(false);

    if (!res.ok) {
      setManageError(data.error || "Something went wrong.");
      return;
    }

    setManagePassword("");
    if (managing === "disable") {
      setManaging(null);
      toast.push("Two-factor authentication is off", "success");
      loadStatus();
    } else {
      setManaging(null);
      setFreshBackupCodes(data.backupCodes);
      toast.push("New backup codes generated", "success");
      loadStatus();
    }
  }

  function cancelManage() {
    setManaging(null);
    setManagePassword("");
    setManageError(null);
  }

  if (loading) {
    return (
      <SectionCard title="Two-factor authentication">
        <p className="text-ink-faint text-sm">Loading…</p>
      </SectionCard>
    );
  }

  // Just finished setup or regenerated codes — show them once, full width.
  if (freshBackupCodes) {
    return (
      <SectionCard
        title="Save your backup codes"
        description="Each code works once and lets you sign in if you lose access to your authenticator app. Store them somewhere safe — this is the only time they'll be shown."
      >
        <BackupCodeList codes={freshBackupCodes} />
        <button onClick={finishBackupCodeReveal} className="btn-primary w-fit mt-4">
          I've saved these codes
        </button>
      </SectionCard>
    );
  }

  // Mid-setup — showing the QR code, waiting on a confirmation code.
  if (setup) {
    return (
      <SectionCard
        title="Set up two-factor authentication"
        description="Scan this with an authenticator app (like Google Authenticator, Authy, or 1Password), then enter the 6-digit code it shows to confirm."
      >
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={setup.qrCodeDataUrl}
            alt="QR code for authenticator app setup"
            className="rounded-lg border border-base-border bg-white p-2 w-[180px] h-[180px] shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-ink-faint text-[11px] mb-1">Can't scan it? Enter this code manually:</p>
            <code className="block text-xs bg-base-raised border border-base-border rounded-lg px-3 py-2 mb-4 break-all">
              {setup.secret}
            </code>

            <form onSubmit={handleVerify} className="flex flex-col gap-3 max-w-xs">
              <Field label="6-digit code">
                <input
                  className="input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  autoFocus
                  required
                />
              </Field>
              {error && <p className="text-danger text-sm">{error}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={cancelSetup} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={verifying} className="btn-primary">
                  {verifying ? "Verifying…" : "Confirm & enable"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </SectionCard>
    );
  }

  // Already enabled — status + management actions.
  if (status?.enabled) {
    return (
      <SectionCard title="Two-factor authentication">
        <div className="flex items-center gap-2 text-sm mb-1">
          <ShieldCheck size={16} className="text-accent-bright" />
          <span className="font-medium">Enabled</span>
        </div>
        <p className="text-ink-soft text-sm leading-relaxed mb-4 max-w-md">
          You'll be asked for a code from your authenticator app when signing in.{" "}
          {status.remainingBackupCodes} backup {status.remainingBackupCodes === 1 ? "code" : "codes"} remaining.
        </p>

        {managing ? (
          <form onSubmit={handleManage} className="flex flex-col gap-3 max-w-sm">
            <Field label="Confirm your password to continue">
              <input
                className="input"
                type="password"
                value={managePassword}
                onChange={(e) => setManagePassword(e.target.value)}
                autoFocus
                required
              />
            </Field>
            {manageError && <p className="text-danger text-sm">{manageError}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={cancelManage} className="btn-secondary">
                Cancel
              </button>
              <button
                type="submit"
                disabled={manageBusy}
                className={
                  managing === "disable"
                    ? "px-4 py-2 rounded-lg text-sm font-medium bg-danger text-white hover:bg-danger/90 transition-colors duration-200 disabled:opacity-60"
                    : "btn-primary"
                }
              >
                {manageBusy ? "Working…" : managing === "disable" ? "Turn off 2FA" : "Generate new codes"}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => setManaging("regenerate")} className="btn-secondary">
              Regenerate backup codes
            </button>
            <button onClick={() => setManaging("disable")} className="btn-secondary text-danger">
              Turn off
            </button>
          </div>
        )}
      </SectionCard>
    );
  }

  // Not enabled yet.
  return (
    <SectionCard
      title="Two-factor authentication"
      description="Add an extra step at sign-in using a code from an authenticator app, on top of your password."
    >
      {error && <p className="text-danger text-sm mb-3">{error}</p>}
      <button onClick={startSetup} disabled={settingUp} className="btn-primary w-fit">
        {settingUp ? "Starting…" : "Set up two-factor authentication"}
      </button>
    </SectionCard>
  );
}

function BackupCodeList({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access denied — the codes are still visible to copy manually.
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 max-w-sm mb-3">
        {codes.map((c) => (
          <code key={c} className="text-xs bg-base-raised border border-base-border rounded-lg px-3 py-2 text-center">
            {c}
          </code>
        ))}
      </div>
      <button onClick={copyAll} className="btn-secondary text-xs inline-flex items-center gap-1.5">
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? "Copied" : "Copy all"}
      </button>
    </div>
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
