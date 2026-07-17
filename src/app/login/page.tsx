"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthIllustration from "@/components/AuthIllustration";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Two-factor step-up: once the server signals a code is required, we
  // keep the email/password in state and resubmit with `otp` attached.
  const [needsOtp, setNeedsOtp] = useState(false);
  const [otp, setOtp] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await signIn("credentials", { email, password, redirect: false });

    setLoading(false);
    if (res?.error === "OTP_REQUIRED") {
      setNeedsOtp(true);
      return;
    }
    if (res?.error) {
      setError("Incorrect email or password.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await signIn("credentials", { email, password, otp, redirect: false });

    setLoading(false);
    if (res?.error === "OTP_INVALID") {
      setError(useBackupCode ? "That backup code didn't work." : "That code didn't match. Try again.");
      setOtp("");
      return;
    }
    if (res?.error) {
      setError("Something went wrong. Try signing in again.");
      setNeedsOtp(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  if (needsOtp) {
    return (
      <div className="min-h-screen flex">
        <AuthIllustration />
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-sm">
            <div className="mb-8">
              <div className="w-8 h-8 rounded-lg bg-accent-gradient mb-4" />
              <p className="text-ink-faint text-sm">One more step</p>
              <h1 className="font-display text-3xl font-semibold mt-1">Verify it's you</h1>
            </div>

            <form onSubmit={handleOtpSubmit} className="flex flex-col gap-4">
              <Field label={useBackupCode ? "Backup code" : "Authenticator code"}>
                <input
                  className="input"
                  type="text"
                  inputMode={useBackupCode ? "text" : "numeric"}
                  autoComplete="one-time-code"
                  placeholder={useBackupCode ? "XXXXX-XXXXX" : "123456"}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                  autoFocus
                />
              </Field>

              {error && <p className="text-danger text-sm">{error}</p>}

              <button type="submit" disabled={loading} className="btn-primary w-full mt-1">
                {loading ? "Verifying…" : "Verify"}
              </button>
            </form>

            <p className="text-center text-sm text-ink-faint mt-6">
              <button
                type="button"
                className="text-accent-bright hover:underline"
                onClick={() => {
                  setUseBackupCode(!useBackupCode);
                  setOtp("");
                  setError(null);
                }}
              >
                {useBackupCode ? "Use authenticator code instead" : "Use a backup code instead"}
              </button>
            </p>
            <p className="text-center text-sm text-ink-faint mt-2">
              <button
                type="button"
                className="text-ink-faint hover:underline"
                onClick={() => {
                  setNeedsOtp(false);
                  setOtp("");
                  setError(null);
                }}
              >
                Back to sign in
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      <AuthIllustration />
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="w-8 h-8 rounded-lg bg-accent-gradient mb-4" />
            <p className="text-ink-faint text-sm">Track every book, film, album, show, and anime</p>
            <h1 className="font-display text-3xl font-semibold mt-1">Welcome back</h1>
          </div>

          <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-4">
            <Field label="Email">
              <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </Field>
            <Field label="Password">
              <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>

            <label className="flex items-center gap-2 text-sm text-ink-soft select-none">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-accent" />
              Remember me
            </label>

            {error && <p className="text-danger text-sm">{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-1">
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="text-center text-sm text-ink-faint mt-6">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-accent-bright hover:underline">Create one</Link>
          </p>
        </div>
      </div>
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
