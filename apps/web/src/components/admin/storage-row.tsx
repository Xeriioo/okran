import { IconCloud, IconDatabase, IconServer2 } from "@tabler/icons-react";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

import { IconTile } from "@/components/admin/icon-tile";
import { ALERT_TEXT } from "@/components/admin/tone";
import { isCritical, UsageBar, UsedBytes } from "@/components/admin/usage-bar";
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
 * One place where content is stored: what it is, how full, and one line under the bar.
 * The dashboard and the storage settings draw it the same way.
 */
export function StorageRow({
  kind,
  name,
  used,
  capacity,
  problem,
  problemTitle,
  broken = false,
  detail,
  action,
  children,
}: {
  kind: StorageKind;
  name: string;
  used: number;
  /** `null` means no limit: then there is no bar, since there is nothing to fill. */
  capacity: number | null;
  /** What is wrong with it. Takes the place of `detail`, which no longer matters then. */
  problem?: string | null;
  problemTitle?: string;
  /** Whether it is out of service now, and not only getting full. */
  broken?: boolean;
  detail: string[];
  /** The row's menu. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  const Icon = KIND_ICONS[kind];
  const alert = broken || isCritical(used, capacity);

  return (
    <li className="flex items-start gap-3 py-3 text-sm">
      <IconTile alert={alert}>
        <Icon />
      </IconTile>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="truncate font-medium">{name}</span>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            <UsedBytes total={capacity} used={used} />
            {" / "}
            {capacity === null
              ? m.settings_storage_backends_capacity_unlimited()
              : formatBytes(capacity)}
          </span>
        </div>
        {capacity !== null && <UsageBar total={capacity} used={used} />}
        {problem ? (
          <p
            className={cn(
              "line-clamp-2 text-pretty text-xs",
              broken ? ALERT_TEXT : "text-foreground"
            )}
            role="alert"
            title={problemTitle}
          >
            {problem}
          </p>
        ) : (
          detail.length > 0 && (
            <p className="text-muted-foreground text-xs">
              {detail.join(" · ")}
            </p>
          )
        )}
        {children}
      </div>
      {action}
    </li>
  );
}
