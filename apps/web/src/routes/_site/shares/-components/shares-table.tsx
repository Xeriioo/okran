import { Checkbox } from "@tessera/ui/components/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";
import { cn } from "@tessera/ui/lib/utils";

import { SelectAllCheckbox } from "@/components/selection-bar";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import type { RowSelection } from "@/hooks/use-row-selection";
import { timeUntil } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { FileTile } from "../../-components/file-tile";
import {
  ShareNotes,
  ShareStateLabel,
  shareMark,
  shareName,
  shareState,
} from "./share-fields";
import type { Share } from "./share-fields";
import { ShareLink } from "./share-link";
import { ShareRowActions } from "./share-row-actions";

/**
 * The wide-screen layout; narrow screens use `SharesList`.
 *
 * Dead rows fade to the secondary color and the expiry column shows why: they are only
 * records now and must stand apart from live ones at a glance. The checkbox and delete
 * button do not fade, since those are what one acts on.
 */
export function SharesTable({
  shares,
  selection,
  onManage,
  onDelete,
}: {
  shares: Share[];
  selection: RowSelection;
  onManage: (share: Share) => void;
  onDelete: (share: Share) => void;
}) {
  const formatDate = useDateTimeFormatter();

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-10 pl-4">
            <SelectAllCheckbox selection={selection} />
          </TableHead>
          <TableHead>{m.shares_col_name()}</TableHead>
          <TableHead className="pl-6">{m.shares_col_created()}</TableHead>
          <TableHead className="max-lg:hidden">
            {m.shares_col_accessed()}
          </TableHead>
          <TableHead>{m.shares_col_expires()}</TableHead>
          <TableHead className="w-28" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {shares.map((share) => {
          const state = shareState(share);
          const dead = state !== "live";
          const name = shareName(share);
          return (
            <TableRow
              className={cn("group/row", dead && "text-muted-foreground")}
              data-state={
                selection.isSelected(share.code) ? "selected" : undefined
              }
              key={share.id}
            >
              <TableCell className="pl-4">
                <Checkbox
                  aria-label={m.selection_select_row({ label: share.code })}
                  checked={selection.isSelected(share.code)}
                  onCheckedChange={(checked) =>
                    selection.setOne(share.code, checked)
                  }
                />
              </TableCell>
              {/* `max-w-0` with a full width: the name takes what the other
                  columns leave and is cut there, instead of widening the table. */}
              <TableCell className="w-full max-w-0 py-2.5">
                <ShareLink
                  className="group flex w-fit max-w-full items-center gap-3.5"
                  share={share}
                  title={name ?? undefined}
                >
                  <FileTile
                    className={cn(
                      "size-9 rounded-[0.75rem]",
                      dead && "opacity-60"
                    )}
                    mark={shareMark(share)}
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span
                      className={cn(
                        "truncate underline-offset-4 group-hover:underline",
                        !name && "font-mono",
                        !dead && "font-medium"
                      )}
                    >
                      {name ?? share.code}
                    </span>
                    <span className="flex items-center gap-2.5 text-muted-foreground text-xs empty:hidden">
                      {name && <span className="font-mono">{share.code}</span>}
                      <ShareNotes share={share} />
                    </span>
                  </span>
                </ShareLink>
              </TableCell>
              <TableCell className="pl-6 text-muted-foreground tabular-nums">
                {formatDate(share.created_at)}
              </TableCell>
              <TableCell className="text-muted-foreground tabular-nums max-lg:hidden">
                {formatDate(share.last_accessed_at)}
              </TableCell>
              <TableCell
                className="tabular-nums"
                title={
                  share.expires_at ? formatDate(share.expires_at) : undefined
                }
              >
                {dead ? (
                  <ShareStateLabel state={state} />
                ) : (
                  ((share.expires_at && timeUntil(share.expires_at)) ??
                  m.shares_never_expires())
                )}
              </TableCell>
              <TableCell className="pr-3">
                <ShareRowActions
                  onDelete={onDelete}
                  onManage={onManage}
                  share={share}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
