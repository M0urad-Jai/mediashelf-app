import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/auth";
import { checkDueCalendarEvents } from "@/lib/notifications/checkDueEvents";

export const dynamic = "force-dynamic";

// GET /api/notifications/check-due — sweeps for calendar events whose date
// has arrived and pushes a notification for each via ntfy.
//
// Two ways to call it:
//  1. With a signed-in session (e.g. the in-app poller in
//     NotificationPoller.tsx) — checks only that user's own events.
//  2. With header `x-cron-secret: <CRON_SECRET>` matching the CRON_SECRET
//     env var — checks every user with notifications enabled. Point an
//     external cron (or the docker host's crontab) at this URL every few
//     minutes for delivery that doesn't depend on a browser tab being
//     open. CRON_SECRET is optional; if it's not set, this path is
//     disabled and only the session-scoped check above works.
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const providedSecret = req.headers.get("x-cron-secret");

  if (cronSecret && providedSecret === cronSecret) {
    const result = await checkDueCalendarEvents();
    return NextResponse.json(result);
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const result = await checkDueCalendarEvents(userId);
  return NextResponse.json(result);
}
