import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";

import { ALERT_TEXT } from "@/components/admin/tone";

/** Past this line it is time to plan; past the next the space is nearly gone. */
export const WARN_PERCENT = 80;
export const CRITICAL_PERCENT = 95;

/**
 * Usage as a percentage of the limit, rounded to an integer.
 *
 * Not capped: the limit is approximate under concurrency, and an overshoot must show
 * as 103%, not stop at 100%.
 */
export function usagePercent(used: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.round((used / total) * 100);
}

/** The shared track: a hairline inset edge keeps its end visible on any surface. */
const TRACK =
  "flex w-full overflow-hidden rounded-[4px] bg-muted ring-1 ring-foreground/8 ring-inset";

/**
 * A usage bar. Do not draw one for something without a limit: a ratio of "unlimited"
 * means nothing.
 *
 * The fill is always ink: with a red or orange accent a healthy bar would look like an
 * alarm, and a full bar already reads as full. `UsedBytes` marks the figure instead.
 *
 * Decorative only: "used / limit" is always written beside it, so screen readers need
 * not hear it twice.
 */
export function UsageBar({
  used,
  total,
  size = "sm",
}: {
  used: number;
  total: number;
  size?: "sm" | "lg";
}) {
  const percent = usagePercent(used, total);

  return (
    <div aria-hidden className={cn(TRACK, size === "lg" ? "h-3" : "h-1.5")}>
      <div
        className={cn(
          "h-full rounded-[4px] bg-foreground/75",
          used > 0 && "min-w-1"
        )}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </div>
  );
}

/** The used figure next to a bar, in the alert colour once the space is nearly gone. */
export function UsedBytes({
  used,
  total,
}: {
  used: number;
  /** `null` when there is no limit. */
  total: number | null;
}) {
  const critical =
    total !== null && usagePercent(used, total) >= CRITICAL_PERCENT;

  return (
    <span
      className={cn(
        "tabular-nums",
        critical ? ["font-medium", ALERT_TEXT] : "text-foreground"
      )}
    >
      {formatBytes(used)}
    </span>
  );
}

/**
 * Ink for one location's segment, dark to light. Color only links a segment to the
 * row that names it; every row states its own numbers, so nothing depends on it.
 */
export function segmentOpacity(index: number): number {
  return Math.max(0.8 - index * 0.2, 0.2);
}

/**
 * Where content lives, as one bar split by location. Callers draw it only when there
 * are at least two locations: a bar with one segment says nothing.
 *
 * Decorative only: every location states its usage elsewhere.
 */
export function SegmentedUsageBar({
  segments,
}: {
  segments: { name: string; usedBytes: number }[];
}) {
  const total = segments.reduce((sum, segment) => sum + segment.usedBytes, 0);

  return (
    <div aria-hidden className={cn(TRACK, "h-3 gap-0.5 bg-transparent ring-0")}>
      {segments.map((segment, index) =>
        segment.usedBytes > 0 ? (
          <div
            className="h-full min-w-1 rounded-[2px] bg-foreground"
            key={segment.name}
            style={{
              opacity: segmentOpacity(index),
              width: `${(segment.usedBytes / total) * 100}%`,
            }}
          />
        ) : null
      )}
    </div>
  );
}

/** The square that ties a row to its segment. */
export function SegmentSwatch({ index }: { index: number }) {
  return (
    <span
      aria-hidden
      className="size-2.5 shrink-0 rounded-[2px] bg-foreground"
      style={{ opacity: segmentOpacity(index) }}
    />
  );
}
