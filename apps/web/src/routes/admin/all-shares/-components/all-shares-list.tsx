import { IconTrash } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { Checkbox } from "@tessera/ui/components/checkbox";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";

import { RuledList } from "@/components/admin/admin-table";
import { ShareAuditLink } from "@/components/admin/audit-log-link";
import { PurgeDate } from "@/components/admin/purge-date";
import { ShareStatus } from "@/components/admin/share-status";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import type { RowSelection } from "@/hooks/use-row-selection";
import {
  isDeadShare,
  ownerLabel,
  shareLabel,
  sizeLabel,
} from "@/lib/admin/admin-shares";
import type { AdminShare } from "@/lib/admin/admin-shares";
import * as m from "@/paraglide/messages";

/**
 * The narrow-screen layout: a ruled list, one share per row.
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
    <RuledList>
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
    </RuledList>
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
        "relative flex items-start gap-3 py-3",
        onSelectedChange && "has-[label:active]:bg-muted/40",
        selected && "bg-muted/60"
      )}
    >
      {onSelectedChange && (
        // The row is the checkbox's label: `after:` stretches it over the row,
        // and the buttons sit above it with z-10.
        // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- Checkbox is a base-ui button; wrapping it in a label associates them
        <label className="mt-0.5 flex pl-1 after:absolute after:inset-0">
          <Checkbox
            aria-label={m.selection_select_row({ label })}
            checked={selected}
            onCheckedChange={onSelectedChange}
          />
        </label>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-muted-foreground text-xs tabular-nums">
        <p
          className={cn(
            "truncate text-sm",
            !dead && "font-medium text-foreground"
          )}
        >
          {label}
        </p>
        <p className="truncate">
          {ownerLabel(share)} · {formatDate(share.created_at)}
        </p>
        <p>
          {sizeLabel(share)} · {m.all_shares_col_served()}{" "}
          {formatBytes(share.bytes_served)}
        </p>
        <p className="flex flex-wrap items-baseline gap-x-2 empty:hidden">
          <ShareStatus quietAvailable share={share} />
          <PurgeDate share={share} />
        </p>
      </div>
      <span className="relative z-10 -my-1 flex shrink-0 text-muted-foreground">
        <ShareAuditLink className="size-10" shareId={share.id} />
        {onDelete && (
          <Button
            aria-label={m.all_shares_delete_aria({ label })}
            className="size-10"
            onClick={onDelete}
            size="icon"
            type="button"
            variant="ghost"
          >
            <IconTrash />
          </Button>
        )}
      </span>
    </li>
  );
}
