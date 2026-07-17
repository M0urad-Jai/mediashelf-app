"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { MailWarning } from "lucide-react";

export default function EmailVerificationBanner() {
  const { data: session } = useSession();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session?.user || session.user.emailVerified) return null;

  async function handleResend() {
    setSending(true);
    setError(null);
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) {
      setError(data.error || "Couldn't send that — try again in a moment.");
      return;
    }
    setSent(true);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-6 py-2.5 bg-warning/10 border-b border-warning/20 text-sm">
      <div className="flex items-center gap-2 text-warning">
        <MailWarning size={15} className="shrink-0" />
        <span>
          {sent
            ? "Verification email sent — check your inbox."
            : "Please verify your email address to secure your account."}
        </span>
      </div>
      {!sent && (
        <button
          onClick={handleResend}
          disabled={sending}
          className="text-warning font-medium hover:underline disabled:opacity-60"
        >
          {sending ? "Sending…" : "Resend verification email"}
        </button>
      )}
      {error && <span className="text-danger text-xs">{error}</span>}
    </div>
  );
}
