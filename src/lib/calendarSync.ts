import { MediaItem } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { TmdbRichDetails } from "@/lib/providers/tmdb";
import type { AniListRichDetails } from "@/lib/providers/anilist";
import type { RawgRichDetails } from "@/lib/providers/rawg";

// Auto-generated events are tagged RELEASE/EPISODE so they can be told
// apart from anything the user scheduled by hand (REWATCH), which
// disabling tracking must leave untouched.
type PlannedEvent = { title: string; type: "RELEASE" | "EPISODE"; date: Date; seasonNumber?: number; episodeNumber?: number };

function futureEventsFor(item: MediaItem, data: unknown): PlannedEvent[] {
  const now = new Date();
  const events: PlannedEvent[] = [];

  if (item.externalSource === "TMDB") {
    const d = data as TmdbRichDetails;
    if (d.kind === "movie" && d.releaseDate) {
      const date = new Date(d.releaseDate);
      if (date > now) events.push({ title: item.title, type: "RELEASE", date });
    } else if (d.kind === "tv") {
      // Season-level, not per-episode — fetching every episode of every
      // season just to find future ones isn't worth the API calls; the
      // premiere date is the useful marker for "something's coming."
      for (const s of d.seasons) {
        if (!s.airDate) continue;
        const date = new Date(s.airDate);
        if (date > now) events.push({ title: `${item.title} — ${s.name}`, type: "EPISODE", date, seasonNumber: s.seasonNumber });
      }
    }
  } else if (item.externalSource === "ANILIST") {
    const d = data as AniListRichDetails;
    if (d.nextAiringEpisode) {
      const date = new Date(d.nextAiringEpisode.airingAt * 1000);
      if (date > now) events.push({ title: item.title, type: "EPISODE", date, episodeNumber: d.nextAiringEpisode.episode });
    }
  } else if (item.externalSource === "RAWG") {
    const d = data as RawgRichDetails;
    if (d.released) {
      const date = new Date(d.released);
      if (date > now) events.push({ title: item.title, type: "RELEASE", date });
    }
  }

  return events;
}

// Replaces every auto-generated (RELEASE/EPISODE) calendar event for this
// item with a fresh set from the current data — simplest way to keep it
// "automatically updated" without diffing old vs new. Manually-scheduled
// REWATCH events are untouched (different type, never selected here).
export async function syncCalendarForItem(item: MediaItem, data: unknown): Promise<void> {
  const planned = futureEventsFor(item, data);
  await prisma.$transaction([
    prisma.calendarEvent.deleteMany({
      where: { mediaItemId: item.id, type: { in: ["RELEASE", "EPISODE"] } },
    }),
    ...planned.map((e) =>
      prisma.calendarEvent.create({
        data: { userId: item.userId, mediaItemId: item.id, title: e.title, type: e.type, date: e.date, seasonNumber: e.seasonNumber ?? null, episodeNumber: e.episodeNumber ?? null },
      })
    ),
  ]);
}

export async function removeCalendarSyncForItem(itemId: string): Promise<void> {
  await prisma.calendarEvent.deleteMany({ where: { mediaItemId: itemId, type: { in: ["RELEASE", "EPISODE"] } } });
}
