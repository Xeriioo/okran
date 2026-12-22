import { IconCloud, IconDatabase, IconServer2 } from "@tabler/icons-react";
import { formatBytes, formatNumber } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

import { IconTile } from "@/components/admin/icon-tile";
import { ROW_DETAIL, ROW_TITLE } from "@/components/admin/item-row";
import {
  isCritical,
  UsageBar,
  usagePercent,
} from "@/components/admin/usage-bar";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

export type StorageKind = "cloud" | "database" | "disk";

const KIND_ICONS = {
  cloud: IconCloud,
  database: IconDatabase,
  disk: IconServer2,
};

/** A local disk's address is a path; every other store has a scheme. */
export function storageKind(url: string): StorageKind {
  return url.includes("://") && !url.startsWith("file:") ? "cloud" : "disk";
}

/**
 * One place where content is stored, drawn like a file being sent: what it is, how full
 * in percent, the bar, then the amounts and what sets it apart. A store that is out of
 * service says so on that last line instead, in red like its tile.
 *
 * The dashboard and the storage settings draw it the same way.
 */
export function StorageRow({
  kind,
  name,
  used,
  capacity,
  problem,
  problemTitle,
  detail,
  action,
  children,
}: {
  kind: StorageKind;
  name: string;
  used: number;
  /** `null` means no limit: then there is no bar, since there is nothing to fill. */
  capacity: number | null;
  /** Why it is out of service. Takes the place of the last line. */
  problem?: string | null;
  problemTitle?: string;
  /** What sets it apart from the others, after the amounts. */
  detail?: string[];
  /** The row's menu. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  const Icon = KIND_ICONS[kind];
  const critical = isCritical(used, capacity);
  const amount =
    capacity === null
      ? formatBytes(used)
      : m.upload_progress_of({
          sent: formatBytes(used),
          total: formatBytes(capacity),
        });

  return (
    <li className="flex items-start gap-3.5 py-2.5">
      <IconTile alert={critical || Boolean(problem)} className="mt-0.5">
        <Icon />
      </IconTile>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-4">
          <span className={ROW_TITLE}>{name}</span>
          {capacity !== null && (
            <span
              className={cn(
                "shrink-0 text-sm tabular-nums",
                critical ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {formatNumber(usagePercent(used, capacity), getLocale())}%
            </span>
          )}
        </div>
        {capacity !== null && (
          <UsageBar name={name} total={capacity} used={used} />
        )}
        {problem ? (
          <p
            className="line-clamp-2 text-pretty text-destructive text-sm"
            role="alert"
            title={problemTitle}
          >
            {problem}
          </p>
        ) : (
          <p className={cn(ROW_DETAIL, "whitespace-normal")}>
            {[amount, ...(detail ?? [])].join(" · ")}
          </p>
        )}
        {children}
      </div>
      {action}
    </li>
  );
}
