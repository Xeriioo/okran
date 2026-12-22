import { Checkbox } from "@tessera/ui/components/checkbox";
import { cn } from "@tessera/ui/lib/utils";

import type { RowSelection } from "@/hooks/use-row-selection";
import { expiryLabel } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { FileSheet } from "../../-components/file-sheet";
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
 * The narrow-screen layout: one row per share, all on one surface.
 *
 * A row says what someone checking the list on a phone wants to know: what it is (its
 * name, or the code when it has none), its code, and how long it has left or why it no
 * longer works. The settings dialog has the rest.
 *
 * The row is a link (stretched with `after:`), with the checkbox and buttons raised
 * above it with `relative`, since a `<button>` cannot go inside an `<a>`.
 *
 * Dead rows fade. Not red: expiring is a normal part of the lifecycle, not an error,
 * and red is kept for things that need action.
 */
export function SharesList({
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
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {shares.map((share) => (
        <ShareRow
          key={share.id}
          onDelete={onDelete}
          onManage={onManage}
          onSelectedChange={(checked) => selection.setOne(share.code, checked)}
          selected={selection.isSelected(share.code)}
          share={share}
        />
      ))}
    </ul>
  );
}

function ShareRow({
  share,
  selected,
  onSelectedChange,
  onManage,
  onDelete,
}: {
  share: Share;
  selected: boolean;
  onSelectedChange: (checked: boolean) => void;
  onManage: (share: Share) => void;
  onDelete: (share: Share) => void;
}) {
  const state = shareState(share);
  const dead = state !== "live";
  const name = shareName(share);

  return (
    <li
      className={cn(
        "relative flex items-center gap-3 py-3 pr-2 pl-4 transition-colors active:bg-muted/50",
        selected && "bg-muted"
      )}
    >
      <Checkbox
        aria-label={m.selection_select_row({ label: share.code })}
        checked={selected}
        className="relative z-10"
        onCheckedChange={onSelectedChange}
      />
      <FileSheet
        className={cn("ml-0.5 h-10", dead && "opacity-60")}
        mark={shareMark(share)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ShareLink
          className={cn(
            "truncate text-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
            !name && "font-mono",
            dead ? "text-muted-foreground" : "font-medium"
          )}
          share={share}
        >
          {name ?? share.code}
        </ShareLink>
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-muted-foreground text-xs tabular-nums">
          {name && <span className="font-mono">{share.code}</span>}
          {dead ? (
            <ShareStateLabel state={state} />
          ) : (
            <span>{expiryLabel(share.expires_at)}</span>
          )}
          <ShareNotes share={share} />
        </span>
      </div>
      <div className="relative z-10 shrink-0">
        <ShareRowActions
          onDelete={onDelete}
          onManage={onManage}
          share={share}
        />
      </div>
    </li>
  );
}
