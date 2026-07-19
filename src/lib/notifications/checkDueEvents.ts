import { prisma } from "@/lib/prisma";
import { decryptNullable } from "@/lib/crypto";
import { sendNtfyNotification } from "@/lib/ntfy";
import { CALENDAR_EVENT_CONFIG } from "@/lib/calendarConfig";

/**
 * Finds calendar events whose date has arrived (today or earlier) and
 * haven't been pushed yet, sends one ntfy notification per event, and
 * marks them as notified so they never fire twice. Called from:
 *  - the check-due API route, either by the client-side poller (this
 *    user's own events) or an external cron hitting it with
 *    x-cron-secret (every user with notifications enabled)
 *
 * Scoping to a single userId is optional — omit it to sweep every user
 * with notifications turned on (what the background loop and cron path
 * do); pass it to check just one signed-in user's own events.
 */
export async function checkDueCalendarEvents(userId?: string) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  // A day ahead of "today" so a date stored as UTC midnight still reads as
  // due for someone in a behind-UTC timezone on the actual day it's for.
  const cutoff = new Date(startOfToday);
  cutoff.setDate(cutoff.getDate() + 1);

  const users = await prisma.user.findMany({
    where: {
      notifyEnabled: true,
      ntfyTopic: { not: null },
      ...(userId ? { id: userId } : {}),
    },
    select: { id: true, ntfyServerUrl: true, ntfyTopic: true, ntfyAuthToken: true },
  });

  let sent = 0;
  const results: { eventId: string; ok: boolean; error?: string }[] = [];

  for (const user of users) {
    const dueEvents = await prisma.calendarEvent.findMany({
      where: { userId: user.id, date: { lt: cutoff }, notifiedAt: null },
      orderBy: { date: "asc" },
      take: 25, // guard against one runaway backlog blocking everything else
    });
    if (dueEvents.length === 0) continue;

    const config = {
      serverUrl: user.ntfyServerUrl,
      topic: user.ntfyTopic,
      authToken: decryptNullable(user.ntfyAuthToken),
    };

    for (const event of dueEvents) {
      const cfg = CALENDAR_EVENT_CONFIG[event.type];
      const result = await sendNtfyNotification({
        config,
        title: `${cfg.label}: ${event.title}`,
        message: event.date <= new Date() ? "Today on your MediaShelf calendar." : "Coming up on your MediaShelf calendar.",
        clickUrl: process.env.NEXTAUTH_URL ? `${process.env.NEXTAUTH_URL}/calendar` : undefined,
      });
      results.push({ eventId: event.id, ok: result.ok, error: result.error });
      if (result.ok) {
        sent += 1;
        await prisma.calendarEvent.update({ where: { id: event.id }, data: { notifiedAt: new Date() } });
      }
    }
  }

  return { checkedUsers: users.length, sent, results };
}
