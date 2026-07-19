import { CalendarEvent, MediaItem, User } from "@prisma/client";
import { decryptField, decryptNullable } from "./crypto";

/**
 * MediaItem.notes is stored encrypted at rest but the column is still
 * called `notes` — these helpers are the only place that ciphertext gets
 * turned into plaintext, right before it goes out over the API. Every
 * route that returns a MediaItem should go through here.
 */
export function toPublicItem<T extends MediaItem>(item: T): T {
  return { ...item, notes: decryptNullable(item.notes) };
}

export function toPublicItems<T extends MediaItem>(items: T[]): T[] {
  return items.map(toPublicItem);
}

// CalendarEvent.notes gets the same at-rest encryption treatment as
// MediaItem.notes — see the comment on toPublicItem above.
export function toPublicCalendarEvent<T extends CalendarEvent>(event: T): T {
  return { ...event, notes: decryptNullable(event.notes) };
}

export function toPublicCalendarEvents<T extends CalendarEvent>(events: T[]): T[] {
  return events.map(toPublicCalendarEvent);
}

export function toPublicUser(
  user: Pick<User, "id" | "email" | "name" | "createdAt"> & Partial<Pick<User, "avatarUrl">>
): { id: string; email: string; name: string | null; avatarUrl: string | null; createdAt: Date } {
  return {
    id: user.id,
    email: decryptField(user.email),
    name: decryptNullable(user.name),
    avatarUrl: decryptNullable(user.avatarUrl ?? null),
    createdAt: user.createdAt,
  };
}
