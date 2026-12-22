import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatBytes, formatNumber } from "@tessera/ui/lib/format";
import type { ReactNode } from "react";

import { LoadError } from "@/components/admin/list-state";
import { UsageBar, usagePercent } from "@/components/admin/usage-bar";
import { useStats } from "@/hooks/admin/use-stats";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

type Stats = components["schemas"]["StatsResponse"];

/**
 * The instance at a glance, one row of figures. Storage comes first and is twice as
 * wide because it is the one figure that can run out.
 */
export function StatsStrip() {
  const stats = useStats();

  if (stats.isError) {
    return <LoadError>{m.dashboard_stats_load_error()}</LoadError>;
  }

  if (!stats.data) {
    // As tall as the strip it stands for on each breakpoint, so nothing moves.
    return <Skeleton className="h-[17.5rem] sm:h-[12.5rem] xl:h-24" />;
  }

  return <Figures stats={stats.data} />;
}

function Figures({ stats }: { stats: Stats }) {
  const locale = getLocale();
  const number = (value: number) => formatNumber(value, locale);
  const quota = stats.quota_bytes ?? null;

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-b pb-6 sm:grid-cols-3 xl:grid-cols-5">
      <Figure
        className="col-span-2 sm:col-span-3 xl:col-span-2"
        label={m.dashboard_stats_stored()}
        value={formatBytes(stats.stored_bytes)}
      >
        {/* `null` means no quota is set: said plainly, not drawn as a ratio against 0. */}
        {quota === null ? (
          m.dashboard_stats_stored_no_quota()
        ) : (
          <span className="flex flex-col gap-1.5 pt-1">
            <UsageBar size="lg" total={quota} used={stats.stored_bytes} />
            {m.dashboard_stats_stored_quota({
              amount: formatBytes(quota),
              percent: number(usagePercent(stats.stored_bytes, quota)),
            })}
          </span>
        )}
      </Figure>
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
        className="max-sm:col-span-2"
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

function Figure({
  label,
  value,
  children,
  className = "",
}: {
  label: string;
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col ${className}`}>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="font-semibold text-2xl tabular-nums tracking-tight">
        {value}
      </dd>
      <dd className="mt-0.5 text-muted-foreground text-xs">{children}</dd>
    </div>
  );
}
