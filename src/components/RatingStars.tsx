"use client";

// Renders (and optionally edits) a 0–5 rating in 0.5 steps.
export default function RatingStars({
  value,
  onChange,
  size = "sm",
}: {
  value: number | null | undefined;
  onChange?: (value: number) => void;
  size?: "sm" | "md";
}) {
  const stars = [1, 2, 3, 4, 5];
  const dim = size === "sm" ? "text-sm" : "text-lg";
  const rating = value ?? 0;

  if (!onChange) {
    if (!value) return <span className="text-ink-faint text-xs">Not rated</span>;
    return (
      <span className={`font-display text-gold ${dim}`} title={`${value} / 5`}>
        {stars
          .map((s) => starChar(rating, s))
          .join(" ")}
      </span>
    );
  }

  return (
    <div className={`flex gap-1 ${dim}`}>
      {stars.map((s) => (
        <button
          key={s}
          type="button"
          className="text-gold hover:scale-110 transition-transform"
          onClick={(e) => {
            const rect = (e.target as HTMLElement).getBoundingClientRect();
            const clickedHalf = e.clientX - rect.left < rect.width / 2;
            onChange(clickedHalf ? s - 0.5 : s);
          }}
          aria-label={`Rate ${s} stars`}
        >
          {starChar(rating, s)}
        </button>
      ))}
    </div>
  );
}

function starChar(rating: number, position: number) {
  if (rating >= position) return "★";
  if (rating >= position - 0.5) return "⯪";
  return "☆";
}
