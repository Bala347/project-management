import { List } from "lucide-react";
import { PROJECT_COLORS } from "@/lib/constants";

export function ProjectIcon({ color, size = 24 }: { color: string; size?: number }) {
  const [bg, fg] = PROJECT_COLORS[color] ?? PROJECT_COLORS.violet;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md"
      style={{ background: bg, color: fg, width: size, height: size }}
    >
      <List size={Math.round(size * 0.65)} strokeWidth={2.6} />
    </span>
  );
}
