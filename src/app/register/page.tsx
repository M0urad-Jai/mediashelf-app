"use client";

import { useState, useMemo } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthIllustration from "@/components/AuthIllustration";

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;

  if (score <= 1) return { score, label: "Weak", color: "bg-danger" };
  if (score <= 3) return { score, label: "Okay", color: "bg-warning" };
  return { score, label: "Strong", color: "bg-success" };
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const strength = useMemo(() => passwordStrength(password), [password]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }

    setLoading(true);
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      setLoading(false);
      setError(data.error || "Could not create account.");
      return;
    }

    const signInRes = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (signInRes?.error) {
      router.push("/login");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex">
      <AuthIllustration />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <div className="w-8 h-8 rounded-lg bg-accent-gradient mb-4" />
            <p className="text-ink-faint text-sm">Track every book, film, album, show, and anime</p>
            <h1 className="font-display text-3xl font-semibold mt-1">Create your account</h1>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field label="Name (optional)">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Email">
              <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </Field>
            <Field label="Password">
              <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              {password && (
                <div className="mt-1">
                  <div className="h-1.5 bg-base-raised rounded-full overflow-hidden flex gap-0.5">
                    <div className={`h-full flex-1 rounded-full transition-colors duration-200 ${strength.score >= 1 ? strength.color : "bg-base-raised"}`} />
                    <div className={`h-full flex-1 rounded-full transition-colors duration-200 ${strength.score >= 3 ? strength.color : "bg-base-raised"}`} />
                    <div className={`h-full flex-1 rounded-full transition-colors duration-200 ${strength.score >= 5 ? strength.color : "bg-base-raised"}`} />
                  </div>
                  <span className="text-[11px] text-ink-faint">{strength.label} — at least 8 characters, with a letter and a number</span>
                </div>
              )}
            </Field>
            <Field label="Confirm password">
              <input className="input" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </Field>

            {error && <p className="text-danger text-sm">{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-1">
              {loading ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="text-center text-sm text-ink-faint mt-6">
            Already have an account?{" "}
            <Link href="/login" className="text-accent-bright hover:underline">Sign in</Link>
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
