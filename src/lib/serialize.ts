import { MediaItem, User } from "@prisma/client";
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
