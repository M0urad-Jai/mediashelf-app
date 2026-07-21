import { MediaType, ItemStatus, QueuePriority } from "@prisma/client";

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

export const QUEUE_CONFIG: Record<QueuePriority, { label: string }> = {
  SOMEDAY: { label: "Someday" },
  NORMAL: { label: "Normal" },
  NEXT: { label: "Next" },
};
export const QUEUE_PRIORITIES = Object.keys(QUEUE_CONFIG) as QueuePriority[];
