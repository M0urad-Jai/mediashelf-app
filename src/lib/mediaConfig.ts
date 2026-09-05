import { MediaType, ItemStatus, QueuePriority } from "@prisma/client";
import type { ComponentType } from "react";
import { BookOpen, Film, Disc3, Tv, Sparkles, BookMarked, Gamepad2 } from "lucide-react";

// Single source of truth for the icon that represents each media type —
// used by the sidebar nav, the dashboard, and ItemCard, so every part of
// the app that shows a media-type icon stays visually consistent.
export const MEDIA_ICONS: Record<MediaType, ComponentType<{ size?: number; className?: string }>> = {
  BOOK: BookOpen,
  MOVIE: Film,
  ALBUM: Disc3,
  SHOW: Tv,
  ANIME: Sparkles,
  MANGA: BookMarked,
  GAME: Gamepad2,
};

// Everything the UI needs to know to render each media type consistently.
// Add a new media type by adding one entry here + one enum value in
// prisma/schema.prisma — nothing else needs to branch on type.
export const MEDIA_CONFIG: Record<
  MediaType,
  {
    slug: string;
    label: string;
    labelSingular: string;
    creatorLabel: string;
    unitLabel: string; // what `progress`/`totalUnits` count in
    drawerCode: string; // catalog-drawer style short code
  }
> = {
  BOOK: {
    slug: "books",
    label: "Books",
    labelSingular: "Book",
    creatorLabel: "Author",
    unitLabel: "pages",
    drawerCode: "B",
  },
  MOVIE: {
    slug: "movies",
    label: "Movies",
    labelSingular: "Movie",
    creatorLabel: "Director",
    unitLabel: "min",
    drawerCode: "M",
  },
  ALBUM: {
    slug: "albums",
    label: "Albums",
    labelSingular: "Album",
    creatorLabel: "Artist",
    unitLabel: "tracks",
    drawerCode: "A",
  },
  SHOW: {
    slug: "shows",
    label: "Shows",
    labelSingular: "Show",
    creatorLabel: "Creator",
    unitLabel: "episodes",
    drawerCode: "S",
  },
  ANIME: {
    slug: "anime",
    label: "Anime",
    labelSingular: "Anime",
    creatorLabel: "Studio",
    unitLabel: "episodes",
    drawerCode: "N",
  },
  MANGA: {
    slug: "manga",
    label: "Manga",
    labelSingular: "Manga",
    creatorLabel: "Author",
    unitLabel: "chapters",
    drawerCode: "G",
  },
  GAME: {
    slug: "games",
    label: "Games",
    labelSingular: "Game",
    creatorLabel: "Developer",
    unitLabel: "hours",
    drawerCode: "V",
  },
};

export const MEDIA_TYPES = Object.keys(MEDIA_CONFIG) as MediaType[];

export function slugToMediaType(slug: string): MediaType | undefined {
  return MEDIA_TYPES.find((t) => MEDIA_CONFIG[t].slug === slug);
}

export const STATUS_CONFIG: Record<
  ItemStatus,
  { label: string; stampLabel: string }
> = {
  PLANNED: { label: "Planned", stampLabel: "TO START" },
  IN_PROGRESS: { label: "In progress", stampLabel: "IN PROGRESS" },
  COMPLETED: { label: "Completed", stampLabel: "COMPLETE" },
  DNF: { label: "Did not finish", stampLabel: "DNF" },
};

export const STATUSES = Object.keys(STATUS_CONFIG) as ItemStatus[];

// Tailwind classes for the *active* state of a status — when a status pill
// or button has been selected. Kept here (instead of in the detail page)
// so every UI that lights up a status uses the same colour per status, and
// the page code doesn't reach into raw hex. Note the In Progress state
// intentionally uses the user's accent (not a hard-coded indigo) so it
// follows the accent colour preference; the other three stay semantic
// (grey for resting, success/danger for terminal states) so "done" still
// reads as done even if the user has picked a weird accent.
export const STATUS_ACTIVE_BG: Record<ItemStatus, string> = {
  PLANNED: "bg-base-raised text-ink",
  IN_PROGRESS: "bg-accent text-white",
  COMPLETED: "bg-success text-white",
  DNF: "bg-danger text-white",
};

export const QUEUE_CONFIG: Record<QueuePriority, { label: string }> = {
  SOMEDAY: { label: "Someday" },
  NORMAL: { label: "Normal" },
  NEXT: { label: "Next" },
};
export const QUEUE_PRIORITIES = Object.keys(QUEUE_CONFIG) as QueuePriority[];
