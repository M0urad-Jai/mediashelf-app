export default function EmptyState({
  label,
  onAdd,
}: {
  label: string;
  onAdd?: () => void;
}) {
  return (
    <div className="border border-dashed border-base-border rounded-card py-16 flex flex-col items-center justify-center text-center gap-3">
      <p className="font-display text-lg text-ink-soft">Nothing here yet.</p>
      <p className="text-sm text-ink-faint max-w-xs">
        Your {label.toLowerCase()} shelf is empty — search for something to add it.
      </p>
      {onAdd && (
        <button onClick={onAdd} className="btn-primary mt-1">
          Add the first one
        </button>
      )}
    </div>
  );
}
