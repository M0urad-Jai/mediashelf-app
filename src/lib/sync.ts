import { prisma } from "@/lib/prisma";
import { MediaItem, MediaType, Prisma } from "@prisma/client";
import { RESOURCE_TO_TYPE } from "@/lib/trakt";

export type SyncEntry = {
  ids?: Record<string, string>;
  title?: string;
  year?: number;
  type: MediaType;
  seasonNumber?: number;
  episodeNumber?: number;
  watchedAt?: string;
  rating?: number;
};

/** Flattens a Trakt-style body ({ movies: [...], shows: [...] }) into entries. */
export function parseSyncBody(body: unknown): SyncEntry[] {
  const obj = (body ?? {}) as Record<string, unknown>;
  const entries: SyncEntry[] = [];
  for (const [resource, type] of Object.entries(RESOURCE_TO_TYPE)) {
    const list = obj[resource];
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      if (entries.length >= 1000) return entries;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const r = raw as Record<string, unknown>;
      const watchedAt = typeof r.watched_at === "string" && Number.isFinite(Date.parse(r.watched_at)) ? r.watched_at : undefined;
      entries.push({
        ids: r.ids && typeof r.ids === "object" && !Array.isArray(r.ids)
          ? Object.fromEntries(Object.entries(r.ids as Record<string, unknown>)
              .filter(([, value]) => typeof value === "string" || typeof value === "number")
              .map(([key, value]) => [key, String(value)]))
          : undefined,
        title: typeof r.title === "string" ? r.title.slice(0, 500) : undefined,
        year: Number.isInteger(r.year) && (r.year as number) > 0 ? r.year as number : undefined,
        type,
        seasonNumber: Number.isInteger(r.season) && (r.season as number) >= 0 ? r.season as number : undefined,
        episodeNumber: Number.isInteger(r.episode) && (r.episode as number) > 0 ? r.episode as number : undefined,
        watchedAt,
        rating: typeof r.rating === "number" ? r.rating : undefined,
      });
    }
  }
  return entries;
}

async function findByIds(userId: string, type: MediaType, ids: Record<string, string>) {
  for (const [provider, id] of Object.entries(ids)) {
    if (!id) continue;
    if (provider === "trakt") {
      const byId = await prisma.mediaItem.findFirst({ where: { id, userId, type } });
      if (byId) return byId;
      continue;
    }
    const match = await prisma.mediaItem.findFirst({
      where: {
        userId,
        type,
        OR: [
          { externalSource: provider.toUpperCase(), externalId: id },
          { externalIds: { path: [provider], equals: id } },
        ],
      },
    });
    if (match) return match;
  }
  return null;
}

/** Same lookup as resolveMediaItems but never creates — for remove endpoints. */
export async function findMediaItems(userId: string, entries: SyncEntry[]): Promise<{ item: MediaItem; entry: SyncEntry }[]> {
  const out: { item: MediaItem; entry: SyncEntry }[] = [];
  for (const entry of entries) {
    let item = entry.ids ? await findByIds(userId, entry.type, entry.ids) : null;
    if (!item && entry.title) {
      item = await prisma.mediaItem.findFirst({
        where: { userId, type: entry.type, title: entry.title, year: entry.year ?? undefined },
      });
    }
    if (item) out.push({ item, entry });
  }
  return out;
}

/** Resolves each entry to a MediaItem, creating one (status PLANNED) if nothing matches. */
export async function resolveMediaItems(userId: string, entries: SyncEntry[]): Promise<{ item: MediaItem; entry: SyncEntry }[]> {
  const out: { item: MediaItem; entry: SyncEntry }[] = [];
  for (const entry of entries) {
    let item = entry.ids ? await findByIds(userId, entry.type, entry.ids) : null;
    if (!item && entry.title) {
      item = await prisma.mediaItem.findFirst({
        where: { userId, type: entry.type, title: entry.title, year: entry.year ?? undefined },
      });
    }
    if (!item) {
      if (!entry.title) continue; // not enough info to create or match
      item = await prisma.mediaItem.create({
        data: {
          userId,
          type: entry.type,
          title: entry.title,
          year: entry.year,
          externalIds: entry.ids as Prisma.InputJsonValue | undefined,
          status: "PLANNED",
        },
      });
    }
    out.push({ item, entry });
  }
  return out;
}
