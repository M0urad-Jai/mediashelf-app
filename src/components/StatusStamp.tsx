import { ItemStatus } from "@prisma/client";
import { STATUS_CONFIG } from "@/lib/mediaConfig";

// All four statuses now use the same token set the rest of the app uses
// (success/danger/accent/base), so there's exactly one "green" for
// COMPLETED and one "red" for DNF — no more parallel hex values that
// drift away from the theme over time.
const STYLE: Record<ItemStatus, string> = {
  PLANNED: "bg-base-raised text-ink-faint border-base-border",
  IN_PROGRESS: "bg-accent-soft text-accent-bright border-accent-dim",
  COMPLETED: "bg-success-soft text-success border-success/40",
  DNF: "bg-danger-soft text-danger border-danger/40",
};

export default function StatusStamp({ status }: { status: ItemStatus }) {
  return (
    <span
      className={`inline-block font-mono text-xs tracking-wide font-medium px-2 py-0.5 rounded-full border ${STYLE[status]}`}
    >
      {STATUS_CONFIG[status].stampLabel}
    </span>
  );
}
