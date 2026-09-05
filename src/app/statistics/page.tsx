"use client";

import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { MediaType, ItemStatus } from "@prisma/client";
import { MEDIA_CONFIG, MEDIA_TYPES, STATUS_CONFIG } from "@/lib/mediaConfig";

type Stats = {
  byType: Record<MediaType, number>;
  byStatus: Record<ItemStatus, number>;
  total: number;
  averageRating: number | null;
  ratingDistribution: Record<string, number>;
  topGenres: { genre: string; count: number }[];
  yearlyProgress: { year: string; count: number }[];
};

const STATUS_COLORS: Record<ItemStatus, string> = {
  PLANNED: "#7B7F8E",
  IN_PROGRESS: "#6D7CFF",
  COMPLETED: "#42D17A",
  DNF: "#FF5D73",
};

const TOOLTIP_STYLE = {
  background: "#20242D",
  border: "1px solid #2A2E3A",
  borderRadius: 8,
  fontSize: 12,
  color: "#F5F6FA",
};

export default function StatisticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then(setStats);
  }, []);

  if (!stats) {
    return <div className="px-6 md:px-8 py-8 text-ink-faint text-sm">Loading…</div>;
  }

  const typeData = MEDIA_TYPES.map((t) => ({ name: MEDIA_CONFIG[t].label, value: stats.byType[t] }));
  const statusData = (Object.keys(stats.byStatus) as ItemStatus[]).map((s) => ({
    name: STATUS_CONFIG[s].label,
    value: stats.byStatus[s],
    color: STATUS_COLORS[s],
  }));
  const ratingData = Object.entries(stats.ratingDistribution).map(([rating, count]) => ({ rating, count }));
  const yearData = stats.yearlyProgress;

  return (
    <div className="px-6 md:px-8 py-8 max-w-6xl mx-auto">
      <header className="mb-8">
        <div className="font-mono text-[11px] tracking-widest text-ink-faint">INSIGHTS</div>
        <h1 className="font-display text-3xl font-semibold mt-1">Statistics</h1>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard label="Total items" value={stats.total} />
        <StatCard label="Completed" value={stats.byStatus.COMPLETED} />
        <StatCard label="In progress" value={stats.byStatus.IN_PROGRESS} />
        <StatCard label="Average rating" value={stats.averageRating ?? "—"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <ChartCard title="Items by Type">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={typeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2E3A" vertical={false} />
              <XAxis dataKey="name" stroke="#7B7F8E" fontSize={12} />
              <YAxis stroke="#7B7F8E" fontSize={12} allowDecimals={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="value" fill="#6D7CFF" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Items by Status">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 justify-center mt-2">
            {statusData.map((s) => (
              <div key={s.name} className="flex items-center gap-1.5 text-xs text-ink-faint">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                {s.name} ({s.value})
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <ChartCard title="Ratings Distribution">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ratingData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2E3A" vertical={false} />
              <XAxis dataKey="rating" stroke="#7B7F8E" fontSize={12} />
              <YAxis stroke="#7B7F8E" fontSize={12} allowDecimals={false} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="count" fill="#F6B545" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Yearly Progress (completed)">
          {yearData.length === 0 ? (
            <p className="text-ink-faint text-sm py-16 text-center">
              Nothing marked completed with a finish date yet.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={yearData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2A2E3A" vertical={false} />
                <XAxis dataKey="year" stroke="#7B7F8E" fontSize={12} />
                <YAxis stroke="#7B7F8E" fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" fill="#45D9B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <ChartCard title="Most Consumed Genres">
        {stats.topGenres.length === 0 ? (
          <p className="text-ink-faint text-sm py-8 text-center">No genres logged yet.</p>
        ) : (
          <div className="flex flex-col gap-2.5 pt-1">
            {stats.topGenres.map((g) => (
              <div key={g.genre} className="flex items-center gap-3">
                <span className="text-xs text-ink-soft w-28 truncate">{g.genre}</span>
                <div className="flex-1 h-2 bg-base-raised rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent-gradient"
                    style={{ width: `${(g.count / stats.topGenres[0].count) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-ink-faint w-6 text-right">{g.count}</span>
              </div>
            ))}
          </div>
        )}
      </ChartCard>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="surface-card rounded-card p-4">
      <div className="font-display text-2xl font-semibold">{value}</div>
      <div className="text-xs text-ink-faint mt-1">{label}</div>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="surface-card rounded-card p-5">
      <h2 className="text-sm font-medium text-ink-soft mb-3">{title}</h2>
      {children}
    </div>
  );
}
