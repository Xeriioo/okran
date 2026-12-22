import { Link } from "@tanstack/react-router";
import { Skeleton } from "@tessera/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";
import { formatBytes } from "@tessera/ui/lib/format";

import { AdminTable, RuledList } from "@/components/admin/admin-table";
import { ListError } from "@/components/admin/list-state";
import { Section, SECTION_LINK } from "@/components/admin/section";
import { ShareStatus } from "@/components/admin/share-status";
import { ShareTile } from "@/components/admin/share-tile";
import { useRecentShares } from "@/hooks/admin/use-all-shares";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { ownerLabel, shareLabel } from "@/lib/admin/admin-shares";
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
        <p className="text-muted-foreground text-sm">
          {m.dashboard_recent_shares_empty()}
        </p>
      )}
      {rows && rows.length > 0 && (
        <>
          <RuledList className="md:hidden">
            {rows.map((share) => (
              <li className="flex items-center gap-3 py-2.5" key={share.id}>
                <ShareTile share={share} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">
                      {shareLabel(share)}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatBytes(share.size_bytes)}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-3 text-muted-foreground text-xs">
                    <span className="truncate tabular-nums">
                      {ownerLabel(share)} · {formatDate(share.created_at)}
                    </span>
                    <span className="shrink-0">
                      <ShareStatus quietAvailable share={share} />
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </RuledList>
          <div className="hidden md:block">
            <AdminTable>
              <TableHeader>
                <TableRow>
                  <TableHead>{m.all_shares_col_content()}</TableHead>
                  <TableHead>{m.all_shares_col_owner()}</TableHead>
                  <TableHead className="text-right">
                    {m.all_shares_col_size()}
                  </TableHead>
                  <TableHead>{m.all_shares_col_created()}</TableHead>
                  <TableHead>{m.all_shares_col_status()}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((share) => (
                  <TableRow key={share.id}>
                    <TableCell className="w-full min-w-40 max-w-0 font-medium">
                      <span className="flex items-center gap-3">
                        <ShareTile share={share} />
                        <span className="truncate">{shareLabel(share)}</span>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-40 truncate text-muted-foreground">
                      {ownerLabel(share)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatBytes(share.size_bytes)}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {formatDate(share.created_at)}
                    </TableCell>
                    <TableCell>
                      <ShareStatus share={share} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </AdminTable>
          </div>
        </>
      )}
    </Section>
  );
}
