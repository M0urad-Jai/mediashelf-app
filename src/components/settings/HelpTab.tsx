"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Bug, Lightbulb } from "lucide-react";
import { SectionCard } from "./shared";

export default function HelpTab() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/meta").then((r) => r.json()).then((d) => setVersion(d.version)).catch(() => {});
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Setup wizard">
        <p className="text-ink-soft text-sm mb-3">Redo the first-run setup (favorite types, calendar, notifications).</p>
        <Link href="/onboarding" className="btn-secondary inline-block">Redo setup</Link>
      </SectionCard>

      <SectionCard title="Documentation">
        <p className="text-ink-soft text-sm leading-relaxed flex items-start gap-2 max-w-md">
          <BookOpen size={15} className="mt-0.5 shrink-0 text-ink-faint" />
          Setup, environment variables, and architecture notes live in{" "}
          <code className="text-xs bg-base-raised px-1 py-0.5 rounded">README.md</code>{" "}
          at the root of this project.
        </p>
      </SectionCard>

      <SectionCard title="Report a bug or request a feature">
        <p className="text-ink-soft text-sm leading-relaxed max-w-md flex items-start gap-2 mb-2">
          <Bug size={15} className="mt-0.5 shrink-0 text-ink-faint" />
          This is a self-hosted, open-source project — bugs and feature
          requests go through your fork&apos;s issue tracker rather than a
          support inbox built into the app.
        </p>
        <p className="text-ink-faint text-[11px] flex items-start gap-2">
          <Lightbulb size={13} className="mt-0.5 shrink-0" />
          Tip: link this section to your fork&apos;s GitHub issues URL once you have one.
        </p>
      </SectionCard>

      <SectionCard title="About">
        <p className="text-ink-soft text-sm">
          MediaShelf {version ? `v${version}` : ""}
        </p>
      </SectionCard>
    </div>
  );
}
