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
      const r = (raw ?? {}) as Record<string, unknown>;
      entries.push({
        ids: (r.ids as Record<string, string>) ?? undefined,
        title: typeof r.title === "string" ? r.title : undefined,
        year: typeof r.year === "number" ? r.year : undefined,
        type,
        seasonNumber: typeof r.season === "number" ? r.season : undefined,
        episodeNumber: typeof r.episode === "number" ? r.episode : undefined,
        watchedAt: typeof r.watched_at === "string" ? r.watched_at : undefined,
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
