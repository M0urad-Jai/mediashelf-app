"use client";

import { useState } from "react";
import { Star } from "lucide-react";

// Renders (and optionally edits) a 0–5 rating in 0.5 steps.
//
// Half-fill is done with two overlapping copies of the exact same star
// icon — a faint outline underneath, and a gold copy clipped to whatever
// percentage (0/50/100%) is actually filled on top — rather than
// swapping in a separate "half star" character. Two different glyphs for
// full vs. half stars can render at inconsistent sizes/weights depending
// on the font; clipping the same icon can't ever mismatch, since it's
// identical geometry either way.
export default function RatingStars({
  value,
  onChange,
  size = "sm",
}: {
  value: number | null | undefined;
  onChange?: (value: number) => void;
  size?: "sm" | "md";
}) {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const [poppedStar, setPoppedStar] = useState<number | null>(null);
  const interactive = !!onChange;
  const px = size === "sm" ? 15 : 20;
  const displayValue = hoverValue ?? value ?? 0;

  if (!interactive && !value) {
    return <span className="text-ink-faint text-xs">Not rated</span>;
  }

  function pickValue(position: number, clientX: number, target: HTMLElement): number {
    const rect = target.getBoundingClientRect();
    const isLeftHalf = clientX - rect.left < rect.width / 2;
    return isLeftHalf ? position - 0.5 : position;
  }

  return (
    <div className="flex items-center gap-0.5" onMouseLeave={() => interactive && setHoverValue(null)}>
      {[1, 2, 3, 4, 5].map((position) => {
        const fillPercent = Math.max(0, Math.min(1, displayValue - (position - 1))) * 100;
        return (
          <button
            key={position}
            type="button"
            disabled={!interactive}
            aria-label={interactive ? `Rate ${position} stars` : undefined}
            className={`relative shrink-0 transition-transform duration-150 ${
              interactive ? "cursor-pointer hover:scale-110 active:scale-95" : "cursor-default"
            } ${poppedStar === position ? "star-pop" : ""}`}
            style={{ width: px, height: px }}
            onMouseMove={(e) => {
              if (!interactive) return;
              setHoverValue(pickValue(position, e.clientX, e.currentTarget));
            }}
            onClick={(e) => {
              if (!interactive) return;
              onChange!(pickValue(position, e.clientX, e.currentTarget));
              setPoppedStar(position);
              window.setTimeout(() => setPoppedStar((p) => (p === position ? null : p)), 260);
            }}
          >
            <Star size={px} strokeWidth={1.75} className="absolute inset-0 text-base-border" />
            <span
              className="absolute inset-0 overflow-hidden transition-[width] duration-150 ease-out"
              style={{ width: `${fillPercent}%` }}
            >
              <Star size={px} strokeWidth={1.75} className="text-gold" fill="currentColor" />
            </span>
          </button>
        );
      })}
    </div>
  );
}
