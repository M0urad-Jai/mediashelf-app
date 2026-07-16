"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { SectionCard } from "./shared";

export default function DataPrivacyTab() {
  const toast = useToast();
  const [downloading, setDownloading] = useState<"json" | "csv" | null>(null);

  async function download(format: "json" | "csv") {
    setDownloading(format);
    try {
      const res = await fetch(`/api/account/export?format=${format}`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mediashelf-export.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.push("Couldn't export your data", "error");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionCard
        title="Export your data"
        description="Downloads your profile, every media item, and your collections. JSON includes everything; CSV covers just your media items."
      >
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => download("json")} disabled={downloading !== null} className="btn-secondary flex items-center gap-2">
            <Download size={15} />
            {downloading === "json" ? "Preparing…" : "Export as JSON"}
          </button>
          <button onClick={() => download("csv")} disabled={downloading !== null} className="btn-secondary flex items-center gap-2">
            <Download size={15} />
            {downloading === "csv" ? "Preparing…" : "Export as CSV"}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="Privacy">
        <p className="text-ink-soft text-sm leading-relaxed">
          MediaShelf is self-hosted and single-user by default — your data
          lives in the database you configured and isn&apos;t shared with
          anyone else or any third party. Notes are encrypted at rest, and
          your email is stored encrypted with a separate lookup index (see{" "}
          <code className="text-xs bg-base-raised px-1 py-0.5 rounded">src/lib/crypto.ts</code>{" "}
          if you want the details).
        </p>
      </SectionCard>
    </div>
  );
}
