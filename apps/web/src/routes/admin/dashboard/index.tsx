import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "@tessera/auth/hooks";
import { cn } from "@tessera/ui/lib/utils";

import { hasPermission, PERMISSIONS } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

import { ConfigSummary } from "./-components/config-summary";
import { NoQuotaWarning } from "./-components/no-quota-warning";
import { RecentShares } from "./-components/recent-shares";
import { ScannerNotice } from "./-components/scanner-notice";
import { StatsStrip } from "./-components/stats-strip";
import { StorageLocations } from "./-components/storage-locations";
import { TrendChart } from "./-components/trend-chart";

export const Route = createFileRoute("/admin/dashboard/")({
  staticData: { title: m.dashboard_title },
  beforeLoad: ({ context, location }) =>
    requirePermission(
      context.queryClient,
      location.href,
      PERMISSIONS.statsRead
    ),
  component: DashboardComponent,
});

/**
 * What needs attention first, then the figures, then what happened (left) and where
 * it is stored and how the instance is set up (right). The two columns are
 * independent, so a short trend does not leave a hole beside a long list.
 *
 * Entry needs only `stats:read`. Settings and all shares need their own permissions,
 * and a block the user cannot see is not drawn. Without `settings:read` the right
 * column has nothing in it and the left one takes the width.
 */
function DashboardComponent() {
  const { data: account } = useSession();
  const canReadSettings = hasPermission(account, PERMISSIONS.settingsRead);
  const canReadShares = hasPermission(account, PERMISSIONS.sharesReadAny);

  return (
    <>
      {canReadSettings && <ScannerNotice />}
      <div className="flex flex-col gap-3">
        <StatsStrip />
        {canReadSettings && <NoQuotaWarning />}
      </div>
      <div
        className={cn(
          "grid grid-cols-1 gap-x-10 gap-y-8",
          canReadSettings && "xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]"
        )}
      >
        <div className="flex min-w-0 flex-col gap-8">
          <TrendChart />
          {canReadShares && <RecentShares />}
        </div>
        {canReadSettings && (
          <div className="flex min-w-0 flex-col gap-8">
            <StorageLocations />
            <ConfigSummary />
          </div>
        )}
      </div>
    </>
  );
}
