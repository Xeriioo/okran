import { DitherBar } from "@okran/ui/components/dots/dither-bar";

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

/** Whether the space is nearly gone. Never, without a limit. */
export function isCritical(used: number, total: number | null): boolean {
  return total !== null && usagePercent(used, total) >= CRITICAL_PERCENT;
}

/**
 * How much of a limit is used, on the site's own bar. Do not draw one for something
 * without a limit: a ratio of "unlimited" means nothing.
 *
 * The fill is always ink; the percentage beside it turns red instead, since a full bar
 * already reads as full.
 */
export function UsageBar({
  name,
  used,
  total,
}: {
  /** What is filling up, for screen readers. */
  name: string;
  used: number;
  total: number;
}) {
  return (
    <DitherBar
      fraction={total > 0 ? Math.min(used / total, 1) : 0}
      name={name}
    />
  );
}
