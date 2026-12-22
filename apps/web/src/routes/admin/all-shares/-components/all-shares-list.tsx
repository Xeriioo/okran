import { IconDots, IconHistory, IconTrash } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@tessera/ui/components/button";
import { Checkbox } from "@tessera/ui/components/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@tessera/ui/components/dropdown-menu";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";

import { useCanReadAudit } from "@/components/admin/audit-log-link";
import { ROW_BUTTON } from "@/components/admin/controls";
import { ROW_DETAIL, ROW_TITLE, RowList } from "@/components/admin/item-row";
import { ShareDetail } from "@/components/admin/share-detail";
import { ShareTile } from "@/components/admin/share-tile";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import type { RowSelection } from "@/hooks/use-row-selection";
import { isDeadShare, shareLabel, sizeLabel } from "@/lib/admin/admin-shares";
import type { AdminShare } from "@/lib/admin/admin-shares";
import * as m from "@/paraglide/messages";

/**
 * The narrow-screen layout, one share per row.
 *
 * Here the admin decides what to clean up. Share codes are hidden from the admin, so a
 * row is not a link: tapping it toggles its checkbox, an easier target on a phone
 * during a batch cleanup than a small box.
 *
 * Expired and used-up rows have a faded name; ones disabled by the malware scanner do
 * not.
 */
export function AllSharesList({
  shares,
  selection,
  onDelete,
}: {
  shares: AdminShare[];
  selection: RowSelection | null;
  onDelete: (share: AdminShare) => void;
}) {
  return (
    <RowList>
      {shares.map((share) => (
        <ShareRow
          key={share.id}
          onDelete={selection ? () => onDelete(share) : null}
          onSelectedChange={
            selection ? (checked) => selection.setOne(share.id, checked) : null
          }
          selected={selection?.isSelected(share.id) ?? false}
          share={share}
        />
      ))}
    </RowList>
  );
}

function ShareRow({
  share,
  selected,
  onSelectedChange,
  onDelete,
}: {
  share: AdminShare;
  selected: boolean;
  /** `null`: no delete permission, so no checkboxes. */
  onSelectedChange: ((checked: boolean) => void) | null;
  onDelete: (() => void) | null;
}) {
  const formatDate = useDateTimeFormatter();
  const label = shareLabel(share);
  const dead = isDeadShare(share);

  return (
    <li
      className={cn(
        "relative -mx-2.5 flex items-center gap-3.5 rounded-[0.8125rem] px-2.5 py-2.5",
        onSelectedChange && "has-[label:active]:bg-muted/50",
        selected && "bg-raised"
      )}
    >
      {onSelectedChange && (
        // The row is the checkbox's label: `after:` stretches it over the row,
        // and the menu sits above it with z-10.
        // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Checkbox is a base-ui button; wrapping it in a label associates them
        <label className="flex after:absolute after:inset-0">
          <Checkbox
            aria-label={m.selection_select_row({ label })}
            checked={selected}
            onCheckedChange={onSelectedChange}
          />
        </label>
      )}
      <ShareTile
        className={cn("max-[22.5rem]:hidden", dead && "opacity-60")}
        share={share}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className={cn(ROW_TITLE, dead && "text-muted-foreground")}>
            {label}
          </p>
          <p className="shrink-0 text-muted-foreground text-sm tabular-nums">
            {sizeLabel(share)}
          </p>
        </div>
        <p className={cn(ROW_DETAIL, "whitespace-normal")}>
          <ShareDetail share={share} />
        </p>
        <p className={cn(ROW_DETAIL, "whitespace-normal")}>
          {formatDate(share.created_at)}
          {share.bytes_served > 0 && (
            <>
              {" · "}
              {m.all_shares_col_served()} {formatBytes(share.bytes_served)}
            </>
          )}
        </p>
      </div>
      <ShareMenu label={label} onDelete={onDelete} shareId={share.id} />
    </li>
  );
}

function ShareMenu({
  label,
  onDelete,
  shareId,
}: {
  label: string;
  onDelete: (() => void) | null;
  shareId: string;
}) {
  const canReadAudit = useCanReadAudit();
  if (!(canReadAudit || onDelete)) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={m.all_shares_actions_aria({ label })}
            className={cn(ROW_BUTTON, "relative z-10 -mr-2")}
            size="icon"
            type="button"
            variant="ghost"
          />
        }
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {canReadAudit && (
          <DropdownMenuItem
            render={
              <Link
                search={{ target_id: shareId, target_type: "share" }}
                to="/admin/audit-log"
              />
            }
          >
            <IconHistory />
            {m.audit_view_log()}
          </DropdownMenuItem>
        )}
        {onDelete && (
          <DropdownMenuItem
            aria-label={m.all_shares_delete_aria({ label })}
            onClick={onDelete}
            variant="destructive"
          >
            <IconTrash />
            {m.common_delete()}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
