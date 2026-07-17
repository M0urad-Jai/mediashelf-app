"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { CheckCircle2, XCircle, MailWarning } from "lucide-react";
import AuthIllustration from "@/components/AuthIllustration";

type Status = "checking" | "ok" | "invalid" | "expired" | "used" | "no-token";

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}

function VerifyEmailContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: session, status: sessionStatus, update } = useSession();
  const token = params.get("token");

  const [status, setStatus] = useState<Status>(token ? "checking" : "no-token");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setStatus(data.status as Status);
        // Refresh the session so the app-wide banner clears immediately
        // if this browser is also the one that's signed in.
        if (data.status === "ok") update();
      })
      .catch(() => {
        if (!cancelled) setStatus("invalid");
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleResend() {
    setResending(true);
    setResendMessage(null);
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setResending(false);
    setResendMessage(res.ok ? "Verification email sent — check your inbox." : data.error || "Couldn't send that email.");
  }

  const isSignedIn = sessionStatus === "authenticated";
  const alreadyVerified = session?.user?.emailVerified;

  return (
    <div className="min-h-screen flex">
      <AuthIllustration />
      <div className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <div className="w-8 h-8 rounded-lg bg-accent-gradient mb-6 mx-auto" />

          {status === "checking" && (
            <>
              <h1 className="font-display text-2xl font-semibold mb-2">Verifying your email…</h1>
              <p className="text-ink-faint text-sm">One moment.</p>
            </>
          )}

          {status === "ok" && (
            <>
              <CheckCircle2 size={40} className="text-success mx-auto mb-4" />
              <h1 className="font-display text-2xl font-semibold mb-2">Email verified</h1>
              <p className="text-ink-faint text-sm mb-6">Your address is confirmed. You're all set.</p>
              <button onClick={() => router.push(isSignedIn ? "/" : "/login")} className="btn-primary w-full">
                {isSignedIn ? "Go to MediaShelf" : "Sign in"}
              </button>
            </>
          )}

          {(status === "invalid" || status === "expired" || status === "used") && (
            <>
              <XCircle size={40} className="text-danger mx-auto mb-4" />
              <h1 className="font-display text-2xl font-semibold mb-2">
                {status === "expired" ? "Link expired" : status === "used" ? "Already verified" : "Invalid link"}
              </h1>
              <p className="text-ink-faint text-sm mb-6">
                {status === "expired" && "That verification link has expired. Request a new one below."}
                {status === "used" && "That verification link was already used — your email may already be verified."}
                {status === "invalid" && "That verification link isn't valid. Double-check the URL, or request a new one below."}
              </p>
              {isSignedIn && !alreadyVerified && (
                <>
                  <button onClick={handleResend} disabled={resending} className="btn-primary w-full">
                    {resending ? "Sending…" : "Send a new verification email"}
                  </button>
                  {resendMessage && <p className="text-ink-faint text-xs mt-3">{resendMessage}</p>}
                </>
              )}
              {!isSignedIn && (
                <p className="text-ink-faint text-sm">
                  <Link href="/login" className="text-accent-bright hover:underline">Sign in</Link> to request a new
                  verification email.
                </p>
              )}
              {isSignedIn && alreadyVerified && (
                <button onClick={() => router.push("/")} className="btn-primary w-full">
                  Go to MediaShelf
                </button>
              )}
            </>
          )}

          {status === "no-token" && (
            <>
              <MailWarning size={40} className="text-warning mx-auto mb-4" />
              <h1 className="font-display text-2xl font-semibold mb-2">Check your inbox</h1>
              <p className="text-ink-faint text-sm mb-6">
                {isSignedIn && alreadyVerified
                  ? "Your email is already verified."
                  : "We sent a verification link when you signed up. Open it to confirm your address."}
              </p>
              {isSignedIn && !alreadyVerified && (
                <>
                  <button onClick={handleResend} disabled={resending} className="btn-primary w-full">
                    {resending ? "Sending…" : "Resend verification email"}
                  </button>
                  {resendMessage && <p className="text-ink-faint text-xs mt-3">{resendMessage}</p>}
                </>
              )}
              {isSignedIn && alreadyVerified && (
                <button onClick={() => router.push("/")} className="btn-primary w-full">
                  Go to MediaShelf
                </button>
              )}
              {!isSignedIn && (
                <p className="text-ink-faint text-sm">
                  <Link href="/login" className="text-accent-bright hover:underline">Sign in</Link> to resend it.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
