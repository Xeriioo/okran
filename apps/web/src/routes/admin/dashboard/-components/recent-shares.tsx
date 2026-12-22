import { Link } from "@tanstack/react-router";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { formatBytes } from "@tessera/ui/lib/format";

import { ItemRow, RowList } from "@/components/admin/item-row";
import { ListError } from "@/components/admin/list-state";
import { Section, SECTION_LINK } from "@/components/admin/section";
import { ShareDetail } from "@/components/admin/share-detail";
import { ShareTile } from "@/components/admin/share-tile";
import { useRecentShares } from "@/hooks/admin/use-all-shares";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { shareLabel } from "@/lib/admin/admin-shares";
import * as m from "@/paraglide/messages";

/**
 * The latest few shares on the instance, from `GET /admin/shares` (needs
 * `shares:read:any`, which the dashboard checks first). Read-only: deleting and
 * paging are on the "All shares" page.
 */
export function RecentShares() {
  const shares = useRecentShares();
  const formatDate = useDateTimeFormatter();
  const rows = shares.data?.data;

  return (
    <Section
      action={
        <Link
          className={SECTION_LINK}
          search={{ page: 1 }}
          to="/admin/all-shares"
        >
          {m.dashboard_recent_shares_view_all()}
        </Link>
      }
      title={m.dashboard_recent_shares_title()}
    >
      {shares.isPending && <Skeleton className="h-60" />}
      {shares.isError && (
        <ListError
          isRetrying={shares.isFetching}
          message={m.all_shares_load_error()}
          onRetry={() => shares.refetch()}
        />
      )}
      {rows?.length === 0 && (
        <p className="pb-2 text-muted-foreground text-sm">
          {m.dashboard_recent_shares_empty()}
        </p>
      )}
      {rows && rows.length > 0 && (
        <RowList>
          {rows.map((share) => (
            <ItemRow
              detail={<ShareDetail share={share} />}
              key={share.id}
              tile={<ShareTile share={share} />}
              title={shareLabel(share)}
              trailing={
                <>
                  <span className="sm:block sm:text-foreground">
                    {formatBytes(share.size_bytes)}
                  </span>
                  <span className="sm:hidden"> · </span>
                  {formatDate(share.created_at)}
                </>
              }
            />
          ))}
        </RowList>
      )}
    </Section>
  );
}
