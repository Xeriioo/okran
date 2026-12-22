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
    // The hairline inset edge keeps the end of the track visible on any surface.
    <div
      aria-hidden
      className={cn(
        "w-full overflow-hidden rounded-[4px] bg-muted ring-1 ring-foreground/8 ring-inset",
        size === "lg" ? "h-3" : "h-1.5"
      )}
    >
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
