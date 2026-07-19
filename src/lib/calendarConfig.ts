import { CalendarEventType } from "@prisma/client";

// Everything the calendar UI needs to render each event type consistently —
// same "one config object" pattern as MEDIA_CONFIG in mediaConfig.ts.
export const CALENDAR_EVENT_CONFIG: Record<
  CalendarEventType,
  { label: string; shortLabel: string; dotClass: string; chipClass: string }
> = {
  RELEASE: {
    label: "Upcoming release",
    shortLabel: "Release",
    dotClass: "bg-accent",
    chipClass: "bg-accent/15 text-accent-bright",
  },
  EPISODE: {
    label: "Episode airing",
    shortLabel: "Episode",
    dotClass: "bg-gold",
    chipClass: "bg-gold/15 text-gold",
  },
  REWATCH: {
    label: "Planned re-watch",
    shortLabel: "Re-watch",
    dotClass: "bg-success",
    chipClass: "bg-success/15 text-success",
  },
};

export const CALENDAR_EVENT_TYPES = Object.keys(CALENDAR_EVENT_CONFIG) as CalendarEventType[];
