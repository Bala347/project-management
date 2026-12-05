import { STATUS_LABEL } from "@/lib/constants";
import type { TaskStatus } from "@/db/schema";

export const STATUS_STYLE: Record<TaskStatus, string> = {
  todo: "bg-[#eceaea] text-[#4d4c4d]",
  in_progress: "bg-[#dbe7fb] text-[#2b5bb5]",
  completed: "bg-[#d6efe3] text-[#2f7556]",
};

export function StatusPill({ status }: { status: TaskStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function TagChip({ tag, onRemove }: { tag: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#f1ecfb] px-2 py-0.5 text-[12px] text-[#5b3fa6]">
      {tag}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove tag ${tag}`} className="leading-none hover:text-ink">
          ×
        </button>
      )}
    </span>
  );
}
