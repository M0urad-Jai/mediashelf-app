import { ItemStatus } from "@prisma/client";
import { STATUS_CONFIG } from "@/lib/mediaConfig";

const STYLE: Record<ItemStatus, string> = {
  PLANNED: "bg-base-raised text-ink-faint border-base-border",
  IN_PROGRESS: "bg-accent-soft text-accent-bright border-accent-dim",
  COMPLETED: "bg-[rgba(46,196,143,0.14)] text-[#4ADE9C] border-[rgba(46,196,143,0.4)]",
  DNF: "bg-danger-soft text-danger border-[rgba(229,72,77,0.4)]",
};

export default function StatusStamp({ status }: { status: ItemStatus }) {
  return (
    <span
      className={`inline-block font-mono text-[10px] tracking-wide font-medium px-2 py-0.5 rounded-full border ${STYLE[status]}`}
    >
      {STATUS_CONFIG[status].stampLabel}
    </span>
  );
}
