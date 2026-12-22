import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "@tessera/auth/hooks";
import { cn } from "@tessera/ui/lib/utils";

import { hasPermission, PERMISSIONS } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

import { ConfigSummary } from "./-components/config-summary";
import { RecentShares } from "./-components/recent-shares";
import { ScannerNotice } from "./-components/scanner-notice";
import { StoragePanel } from "./-components/storage-panel";
import { TrendPanel } from "./-components/trend-panel";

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
 * How full it is comes first, then what has been happening. The two columns are
 * independent, so a short panel does not leave a hole beside a long one.
 *
 * Entry needs only `stats:read`. Settings and all shares need their own permissions,
 * and a block the user cannot see is not drawn.
 */
function DashboardComponent() {
  const { data: account } = useSession();
  const canReadSettings = hasPermission(account, PERMISSIONS.settingsRead);
  const canReadShares = hasPermission(account, PERMISSIONS.sharesReadAny);

  return (
    <>
      {canReadSettings && <ScannerNotice />}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className={COLUMN}>
          <StoragePanel canReadSettings={canReadSettings} />
          {/* On one column it goes last: it is there to be looked up, not read. */}
          {canReadSettings && (
            <div className="max-xl:order-last">
              <ConfigSummary />
            </div>
          )}
        </div>
        <div className={COLUMN}>
          <TrendPanel />
          {canReadShares && <RecentShares />}
        </div>
      </div>
    </>
  );
}

/** Dissolves on one column, so the panels of both can be put in one order. */
const COLUMN = cn("flex min-w-0 flex-col gap-4", "max-xl:contents");
