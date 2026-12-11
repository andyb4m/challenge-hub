import type { ZoneSplit } from "@/lib/challenges/zone";
import { cn } from "@/lib/utils";

// Neutral, not semantic: teal means "in bonus range" only. Low reads
// brightest (where the bonus wants your time), high dimmest. Segments are
// separated by a 2px gap, so they stay distinct without relying on colour.
const SEGMENTS = [
  { key: "low", label: "low", className: "bg-foreground" },
  { key: "mid", label: "mid", className: "bg-muted" },
  { key: "high", label: "high", className: "bg-line-strong" },
] as const;

/**
 * The signature element: low / mid / high intensity as one bar, with the
 * three shares (summing to 100%) spelled out beneath it.
 */
export function ZoneSplitBar({ split, className }: { split: ZoneSplit; className?: string }) {
  const total = split.minutes.low + split.minutes.mid + split.minutes.high;
  const visible = SEGMENTS.filter((s) => split.minutes[s.key] > 0);
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex h-2 gap-0.5" aria-hidden="true">
        {visible.map((s) => (
          <span
            key={s.key}
            className={cn("h-full first:rounded-l-full last:rounded-r-full", s.className)}
            style={{ width: `${(split.minutes[s.key] / total) * 100}%` }}
          />
        ))}
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {SEGMENTS.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", s.className)} />
            {split.percent[s.key]}% {s.label}
          </span>
        ))}
      </p>
    </div>
  );
}
