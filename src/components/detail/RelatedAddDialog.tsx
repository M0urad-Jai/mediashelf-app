"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useEscapeKey } from "@/lib/useEscapeKey";
import type { RelatedItemRef } from "./shared";

export default function RelatedAddDialog({
  item,
  busy,
  onConfirm,
  onCancel,
}: {
  item: RelatedItemRef;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEscapeKey(onCancel, true);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onCancel}>
      <div
        className="bg-[#0f0f10] border border-base-border rounded-2xl w-full max-w-sm p-6 flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-20 h-28 rounded-lg overflow-hidden bg-base-raised border border-base-border mb-4 shrink-0">
          {item.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.coverUrl} alt="" className="w-full h-full object-cover" />
          )}
        </div>

        <h2 className="font-display text-lg font-semibold text-white mb-1.5">{item.title}</h2>
        <p className="text-ink-soft text-sm mb-6">Would you like to add this title to your library?</p>

        <div className="flex gap-2 w-full">
          <button onClick={onCancel} disabled={busy} className="btn-secondary flex-1">
            Cancel
          </button>
          <button onClick={onConfirm} disabled={busy} className="btn-primary flex-1">
            {busy ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
