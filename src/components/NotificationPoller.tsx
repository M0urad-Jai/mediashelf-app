"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

// Every 10 minutes while the app is open, ask the server to sweep this
// account's calendar events for anything whose date has arrived and push
// an ntfy notification for it. This is what makes notifications actually
// fire day-to-day for most self-hosted setups — the server-side check in
// checkDueEvents.ts does the real work and the push itself reaches the
// phone/desktop even if this tab is later closed, but *triggering* that
// check still needs something to hit the endpoint periodically. Visiting
// the app (or just leaving a tab open) is what does that here.
//
// For always-on delivery even when the app is never opened, point an
// external cron at GET /api/notifications/check-due with an
// `x-cron-secret` header — see that route for details.
const POLL_INTERVAL_MS = 10 * 60 * 1000;

export default function NotificationPoller() {
  const { status } = useSession();

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;
    const check = () => {
      fetch("/api/notifications/check-due").catch(() => {
        // Best-effort — a missed check just gets caught on the next poll.
      });
    };

    check();
    const id = setInterval(() => {
      if (!cancelled) check();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [status]);

  return null;
}
