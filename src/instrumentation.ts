/**
 * Best-effort background delivery for calendar notifications, so pushes
 * still go out even if nobody has the app open. Next.js calls register()
 * once when the server process starts (see
 * https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation).
 *
 * This is a nice-to-have, not the primary delivery path — that's the
 * client-side poller (src/components/NotificationPoller.tsx), which works
 * on every Next.js version without any extra setup. This only helps in a
 * long-running `next start` process; it does nothing on serverless hosts
 * that spin instances up per-request, and a dev-mode hot reload can start
 * a second interval, which the module-level guard below prevents from
 * stacking.
 *
 * If your Next.js version logs a warning about `experimental.instrumentationHook`
 * in next.config.mjs, it's safe to delete that line — recent versions run
 * this file without it. If you'd rather not rely on the server process
 * staying up at all, skip this and point an external cron at
 * GET /api/notifications/check-due with an `x-cron-secret` header instead.
 */

const CHECK_INTERVAL_MS = 15 * 60 * 1000;

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const g = globalThis as unknown as { __mediashelfNotifyInterval?: NodeJS.Timeout };
  if (g.__mediashelfNotifyInterval) return; // already scheduled (dev hot-reload)

  const { checkDueCalendarEvents } = await import("@/lib/notifications/checkDueEvents");

  const run = () => {
    checkDueCalendarEvents().catch((err) => {
      console.error("[notifications] due-event sweep failed:", err);
    });
  };

  run();
  g.__mediashelfNotifyInterval = setInterval(run, CHECK_INTERVAL_MS);
}
