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

/** Whether the space is nearly gone. Never, without a limit. */
export function isCritical(used: number, total: number | null): boolean {
  return total !== null && usagePercent(used, total) >= CRITICAL_PERCENT;
}

/** Side of one grain of the dithered end, in CSS pixels. */
const GRAIN = 2;
const TAIL_COLUMNS = 10;

/** An ordered (Bayer) matrix: which grains go first as the ink thins out. */
const THRESHOLDS = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((row) => row.map((level) => (level + 0.5) / 16));

/** The tail's grains as one path, for a bar that is `rows` grains tall. */
function tailPath(rows: number): string {
  let path = "";
  for (let column = 0; column < TAIL_COLUMNS; column += 1) {
    const density = 1 - (column + 0.5) / TAIL_COLUMNS;
    for (let row = 0; row < rows; row += 1) {
      const threshold = THRESHOLDS.at(row % 4)?.at(column % 4) ?? 1;
      if (density > threshold) {
        path += `M${column} ${row}h1v1h-1z`;
      }
    }
  }
  return path;
}

const BAR_SIZES = {
  lg: { className: "h-3", path: tailPath(6), rows: 6 },
  sm: { className: "h-1.5", path: tailPath(3), rows: 3 },
};

/**
 * A usage bar. Do not draw one for something without a limit: a ratio of "unlimited"
 * means nothing.
 *
 * The fill is always ink: with a red or orange accent a healthy bar would look like an
 * alarm, and a full bar already reads as full. `UsedBytes` marks the figure instead.
 * It breaks up into grains over its last pixels, since the limit is approximate under
 * concurrency; at the limit there is nothing left to break into and it ends square.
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
  const { className, path, rows } = BAR_SIZES[size];

  return (
    // The hairline inset edge keeps the end of the track visible on any surface.
    <div
      aria-hidden
      className={cn(
        "w-full overflow-hidden rounded-[4px] bg-muted ring-1 ring-foreground/8 ring-inset",
        className
      )}
    >
      <div
        className={cn(
          "flex h-full overflow-hidden text-foreground/75",
          used > 0 && "min-w-1"
        )}
        style={{ width: `${Math.min(percent, 100)}%` }}
      >
        <span className="h-full flex-1 bg-current" />
        {percent < 100 && (
          <svg
            className="h-full shrink-0 fill-current"
            shapeRendering="crispEdges"
            viewBox={`0 0 ${TAIL_COLUMNS} ${rows}`}
            width={TAIL_COLUMNS * GRAIN}
          >
            <path d={path} />
          </svg>
        )}
      </div>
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
  const critical = isCritical(used, total);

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
