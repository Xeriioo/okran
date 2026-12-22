import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useSession } from "@tessera/auth/hooks";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import {
  ListEmpty,
  ListError,
  ListSkeleton,
} from "@/components/admin/list-state";
import { Pager } from "@/components/admin/pager";
import { Surface } from "@/components/admin/section";
import {
  SelectAllCheckbox,
  SelectAllRow,
  SelectionBar,
} from "@/components/selection-bar";
import { useAllShares } from "@/hooks/admin/use-all-shares";
import { useRowSelection } from "@/hooks/use-row-selection";
import type { RowSelection } from "@/hooks/use-row-selection";
import { isDeadShare } from "@/lib/admin/admin-shares";
import type { AdminShare } from "@/lib/admin/admin-shares";
import { PAGE_SIZE, pageSearchSchema } from "@/lib/admin/page-search";
import { hasPermission, PERMISSIONS } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

import { AllSharesList } from "./-components/all-shares-list";
import { AllSharesTable } from "./-components/all-shares-table";
import { DeleteShareDialog } from "./-components/delete-share-dialog";

/**
 * Every share on the instance, for finding what to clean up. Unlike "My shares", codes
 * are not shown: reading every share's code means being able to open every share, and
 * that is a different power (see AdminShareResponse).
 */
export const Route = createFileRoute("/admin/all-shares/")({
  beforeLoad: ({ context, location }) =>
    requirePermission(
      context.queryClient,
      location.href,
      PERMISSIONS.sharesReadAny
    ),
  component: AllSharesComponent,
  staticData: { title: m.all_shares_page_title },
  validateSearch: pageSearchSchema,
});

function AllSharesComponent() {
  const { page } = Route.useSearch();
  const shares = useAllShares((page - 1) * PAGE_SIZE);
  const { data: account } = useSession();
  const [deleting, setDeleting] = useState<AdminShare[]>([]);

  const canDelete = hasPermission(account, PERMISSIONS.sharesDeleteAny);
  const rows = shares.data?.data ?? [];
  const selection = useRowSelection(
    rows.map((share) => share.id),
    page
  );
  // No delete permission, no checkboxes: there would be nothing to do with a selection.
  const rowSelection = canDelete ? selection : null;

  const deadIds = rows.filter(isDeadShare).map((share) => share.id);

  const handleDeleteSelected = () =>
    setDeleting(rows.filter((share) => selection.isSelected(share.id)));

  // Drop deleted ones from the selection and the dialog; what stays in the dialog is what to retry.
  const handleDeleted = (ids: string[]) => {
    selection.deselect(ids);
    setDeleting((current) =>
      current.filter((share) => !ids.includes(share.id))
    );
  };

  // Deleting every row on the last page empties it: go back to the new last
  // page instead of showing "no shares".
  if (shares.data && rows.length === 0 && page > 1) {
    return (
      <Navigate
        replace
        search={{
          page: Math.max(1, Math.ceil(shares.data.meta.total / PAGE_SIZE)),
        }}
        to="/admin/all-shares"
      />
    );
  }

  return (
    <>
      <Surface
        className={cn("gap-1", selection.selected.length > 0 && "max-md:mb-20")}
      >
        <SummaryBar
          deadIds={deadIds}
          onDelete={handleDeleteSelected}
          selection={rows.length > 0 ? rowSelection : null}
          total={shares.data?.meta.total}
        />
        {shares.isPending && <ListSkeleton />}
        {shares.isError && (
          <ListError
            isRetrying={shares.isFetching}
            message={m.all_shares_load_error()}
            onRetry={() => shares.refetch()}
          />
        )}
        {shares.data && rows.length === 0 && (
          <ListEmpty>{m.all_shares_empty()}</ListEmpty>
        )}
        {rows.length > 0 && (
          <>
            <div className="xl:hidden">
              {rowSelection && (
                <>
                  <SelectAllRow deadIds={deadIds} selection={rowSelection} />
                  {/* From `md` up the selection bar already has "select dead". */}
                  {/* oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Checkbox is a base-ui button; wrapping it in a label associates them */}
                  <label className="hidden w-fit cursor-pointer items-center gap-3.5 py-2 text-muted-foreground text-sm md:flex">
                    <SelectAllCheckbox selection={rowSelection} />
                    {m.selection_select_page()}
                  </label>
                </>
              )}
              <AllSharesList
                onDelete={(share) => setDeleting([share])}
                selection={rowSelection}
                shares={rows}
              />
            </div>
            <div className="hidden xl:block">
              <AllSharesTable
                onDelete={(share) => setDeleting([share])}
                selection={rowSelection}
                shares={rows}
              />
            </div>
          </>
        )}
        {deadIds.length > 0 && (
          <p className="max-w-[90ch] text-pretty py-2 text-muted-foreground text-sm">
            {m.all_shares_dead_note()}
          </p>
        )}
        {shares.data && (
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            to="/admin/all-shares"
            total={shares.data.meta.total}
          />
        )}
      </Surface>

      {canDelete && (
        <DeleteShareDialog
          onDeleted={handleDeleted}
          onOpenChange={(open) => {
            if (!open) {
              setDeleting([]);
            }
          }}
          shares={deleting}
        />
      )}
    </>
  );
}

/**
 * How many shares there are. On wide screens it gives way to the selection's own bar,
 * on the same line, so ticking a row moves nothing.
 */
function SummaryBar({
  deadIds,
  onDelete,
  selection,
  total,
}: {
  deadIds: string[];
  onDelete: () => void;
  /** `null` when there is nothing to select, or no permission to act on it. */
  selection: RowSelection | null;
  /** Missing until the first page has loaded. */
  total?: number;
}) {
  return (
    <div className="flex min-h-10 flex-col justify-center md:flex-row md:items-center md:justify-between">
      <p
        className={cn(
          "min-h-5 text-pretty text-muted-foreground text-sm tabular-nums",
          selection && selection.selected.length > 0 && "md:hidden"
        )}
      >
        {total !== undefined && m.all_shares_summary({ total })}
      </p>
      {selection && (
        // The shared bar in the console's shapes: its delete button is a chip in red
        // ink, not a red block.
        <div
          className={cn(
            "md:flex-1 md:[&_button:disabled]:hidden md:[&_section]:justify-end",
            "[&_[data-slot=button]]:h-8.5 [&_[data-slot=button]]:rounded-[0.8125rem] [&_[data-slot=button]]:px-3 [&_[data-slot=button]]:font-normal [&_[data-slot=button]]:text-sm [&_[data-slot=button]]:pointer-coarse:h-10 [&_[data-slot=button]_svg]:size-4!",
            "[&_[data-slot=button]:last-child]:border-border [&_[data-slot=button]:last-child]:bg-transparent [&_[data-slot=button]:last-child]:hover:bg-destructive/10",
            "max-md:[&_section]:rounded-[1.125rem] max-md:[&_section]:bg-raised"
          )}
        >
          <SelectionBar
            deadIds={deadIds}
            onDelete={onDelete}
            selection={selection}
          />
        </div>
      )}
    </div>
  );
}
