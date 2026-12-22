import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatBytes, formatNumber } from "@tessera/ui/lib/format";
import type { ReactNode } from "react";

import { useStats } from "@/hooks/admin/use-stats";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

type Stats = components["schemas"]["StatsResponse"];

/**
 * What the instance has done so far, under the chart of it. A failed request is
 * reported by the storage panel, which reads the same figures.
 */
export function ActivityFigures() {
  const stats = useStats();

  if (stats.isError) {
    return null;
  }
  if (!stats.data) {
    return <Skeleton className="h-32 sm:h-18" />;
  }
  return <Figures stats={stats.data} />;
}

function Figures({ stats }: { stats: Stats }) {
  const locale = getLocale();
  const number = (value: number) => formatNumber(value, locale);

  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
      <Figure label={m.dashboard_stats_shares()} value={number(stats.shares)}>
        {m.dashboard_stats_shares_live({ count: number(stats.live_shares) })}
      </Figure>
      <Figure
        label={m.dashboard_stats_served()}
        value={formatBytes(stats.bytes_served)}
      >
        {/* Redirected bytes are what was requested, not delivered, so they are listed
            separately instead of added to the main figure. */}
        {stats.bytes_redirected > 0
          ? m.dashboard_stats_served_redirected({
              amount: formatBytes(stats.bytes_redirected),
            })
          : m.dashboard_stats_served_direct()}
      </Figure>
      <Figure
        label={m.dashboard_stats_accounts()}
        value={number(stats.accounts)}
      >
        {m.dashboard_stats_accounts_detail({
          count: number(stats.administrators),
        })}
      </Figure>
    </dl>
  );
}

/** A column of three lines; on a phone, the figure moves to the right of its name. */
function Figure({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-4 gap-y-0.5 text-sm sm:grid-cols-1">
      <dt className="text-muted-foreground max-sm:text-foreground">{label}</dt>
      <dd className="text-xl leading-7 tracking-tight tabular-nums max-sm:row-span-2 max-sm:text-base">
        {value}
      </dd>
      <dd className="text-pretty text-muted-foreground">{children}</dd>
    </div>
  );
}
