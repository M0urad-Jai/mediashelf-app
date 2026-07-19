"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { CalendarEventType } from "@prisma/client";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Repeat, Tv, Film } from "lucide-react";
import { CALENDAR_EVENT_CONFIG, CALENDAR_EVENT_TYPES } from "@/lib/calendarConfig";
import CalendarEventModal, { CalendarEventDTO } from "@/components/CalendarEventModal";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function buildGrid(cursor: Date): Date[] {
  const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
  const gridStart = new Date(monthStart);
  gridStart.setDate(gridStart.getDate() - gridStart.getDay());
  const gridEnd = new Date(monthEnd);
  gridEnd.setDate(gridEnd.getDate() + (6 - gridEnd.getDay()));

  const days: Date[] = [];
  const cur = new Date(gridStart);
  while (cur <= gridEnd) {
    days.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

function formatUpcomingDate(d: Date) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 1 && diffDays < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

const TYPE_ICON: Record<CalendarEventType, React.ComponentType<{ size?: number; className?: string }>> = {
  RELEASE: Film,
  EPISODE: Tv,
  REWATCH: Repeat,
};

export default function CalendarPage() {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [events, setEvents] = useState<CalendarEventDTO[] | null>(null);
  const [upcoming, setUpcoming] = useState<CalendarEventDTO[] | null>(null);
  const [activeTypes, setActiveTypes] = useState<Set<CalendarEventType>>(new Set(CALENDAR_EVENT_TYPES));
  const [modalDate, setModalDate] = useState<Date | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEventDTO | null>(null);

  const grid = useMemo(() => buildGrid(cursor), [cursor]);

  async function loadMonth() {
    const start = grid[0];
    const end = grid[grid.length - 1];
    const res = await fetch(`/api/calendar?start=${dateKey(start)}&end=${dateKey(end)}`);
    const data = await res.json();
    setEvents(data.events || []);
  }

  async function loadUpcoming() {
    const res = await fetch(`/api/calendar`);
    const data = await res.json();
    setUpcoming((data.events || []).slice(0, 8));
  }

  useEffect(() => {
    loadMonth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor]);

  useEffect(() => {
    loadUpcoming();
  }, []);

  function refreshAll() {
    loadMonth();
    loadUpcoming();
  }

  function toggleType(t: CalendarEventType) {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEventDTO[]>();
    for (const e of events ?? []) {
      if (!activeTypes.has(e.type)) continue;
      const key = dateKey(new Date(e.date));
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return map;
  }, [events, activeTypes]);

  const visibleUpcoming = useMemo(
    () => (upcoming ?? []).filter((e) => activeTypes.has(e.type)),
    [upcoming, activeTypes]
  );

  const today = new Date();
  const monthLabel = cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  function closeModal() {
    setModalDate(null);
    setEditingEvent(null);
  }

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <header className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <div className="font-mono text-[10px] tracking-widest text-ink-faint">SCHEDULE</div>
          <h1 className="font-display text-3xl font-semibold mt-1">Calendar</h1>
        </div>
        <button onClick={() => setModalDate(new Date())} className="btn-primary flex items-center gap-1.5">
          <Plus size={15} /> Add event
        </button>
      </header>

      {/* Type filter chips */}
      <div className="flex flex-wrap gap-2 mb-6">
        {CALENDAR_EVENT_TYPES.map((t) => {
          const active = activeTypes.has(t);
          const cfg = CALENDAR_EVENT_CONFIG[t];
          return (
            <button
              key={t}
              onClick={() => toggleType(t)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors duration-200 ${
                active ? cfg.chipClass : "bg-base-raised text-ink-faint hover:text-ink-soft"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
              {cfg.shortLabel}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
        {/* Month grid */}
        <div className="surface-card rounded-card p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold">{monthLabel}</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-soft hover:bg-base-raised hover:text-ink transition-colors duration-200"
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}
                className="px-3 h-8 flex items-center justify-center rounded-lg text-xs text-ink-soft hover:bg-base-raised hover:text-ink transition-colors duration-200"
              >
                Today
              </button>
              <button
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-soft hover:bg-base-raised hover:text-ink transition-colors duration-200"
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 mb-1">
            {WEEKDAY_LABELS.map((w) => (
              <div key={w} className="text-center text-[11px] text-ink-faint py-1">{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {grid.map((day) => {
              const inMonth = day.getMonth() === cursor.getMonth();
              const isToday = isSameDay(day, today);
              const dayEvents = eventsByDay.get(dateKey(day)) ?? [];
              const shown = dayEvents.slice(0, 3);
              const overflow = dayEvents.length - shown.length;
              return (
                <button
                  key={dateKey(day)}
                  onClick={() => setModalDate(day)}
                  className={`min-h-[86px] text-left rounded-lg p-1.5 flex flex-col gap-1 border transition-colors duration-200 ${
                    inMonth ? "border-base-border hover:border-accent-dim" : "border-transparent opacity-40 hover:opacity-70"
                  } ${isToday ? "bg-accent-soft border-accent-dim" : "hover:bg-base-raised"}`}
                >
                  <span className={`text-[11px] ${isToday ? "text-accent-bright font-semibold" : "text-ink-soft"}`}>
                    {day.getDate()}
                  </span>
                  <div className="flex flex-col gap-0.5">
                    {shown.map((e) => {
                      const cfg = CALENDAR_EVENT_CONFIG[e.type];
                      return (
                        <span
                          key={e.id}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setEditingEvent(e);
                          }}
                          className={`truncate text-[10px] px-1.5 py-0.5 rounded ${cfg.chipClass} hover:opacity-80`}
                        >
                          {e.title}
                        </span>
                      );
                    })}
                    {overflow > 0 && (
                      <span className="text-[10px] text-ink-faint px-1.5">+{overflow} more</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Upcoming list */}
        <div className="surface-card rounded-card p-4">
          <h2 className="font-display text-lg font-semibold mb-3">Upcoming</h2>
          {visibleUpcoming.length === 0 ? (
            <div className="flex flex-col items-center text-center gap-2 py-8">
              <CalendarDays size={22} className="text-ink-faint" />
              <p className="text-ink-faint text-sm">Nothing scheduled — add a release, an episode, or a re-watch.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {visibleUpcoming.map((e) => {
                const Icon = TYPE_ICON[e.type];
                const cfg = CALENDAR_EVENT_CONFIG[e.type];
                const content = (
                  <div
                    onClick={() => setEditingEvent(e)}
                    className="flex items-center gap-3 py-2 px-1.5 -mx-1.5 rounded-lg hover:bg-base-raised transition-colors duration-200 cursor-pointer"
                  >
                    <div className="w-9 h-12 shrink-0 rounded-md overflow-hidden bg-base-raised relative flex items-center justify-center">
                      {e.mediaItem?.coverUrl ? (
                        <Image src={e.mediaItem.coverUrl} alt="" fill sizes="36px" className="object-cover" />
                      ) : (
                        <Icon size={14} className="text-ink-faint" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm truncate">{e.title}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${cfg.chipClass}`}>{cfg.shortLabel}</span>
                        <span className="text-[11px] text-ink-faint">{formatUpcomingDate(new Date(e.date))}</span>
                      </div>
                    </div>
                  </div>
                );
                return <div key={e.id}>{content}</div>;
              })}
            </div>
          )}
        </div>
      </div>

      {(modalDate || editingEvent) && (
        <CalendarEventModal
          initialDate={modalDate ?? undefined}
          event={editingEvent ?? undefined}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            refreshAll();
          }}
          onDeleted={() => {
            closeModal();
            refreshAll();
          }}
        />
      )}
    </div>
  );
}
