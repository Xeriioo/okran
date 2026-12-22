import {
  IconAdjustmentsHorizontal,
  IconExternalLink,
  IconTrash,
} from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";

import * as m from "@/paraglide/messages";

import { shareState } from "./share-fields";
import type { Share } from "./share-fields";
import { ShareLink } from "./share-link";

/**
 * The buttons shared by the table and the mobile list: open in a new tab, edit settings and delete.
 * The actions themselves are in `ManageShareDialog` and `DeleteShareDialog`.
 *
 * A dead share cannot be edited: its files go on the next sweep after it dies, so
 * extending it or adding retrievals gets a 410 (`share_content_removed`) and the dialog
 * would only hit a wall. Delete stays, as the way to clear the record.
 *
 * They stay quiet until their row (`group/row`) is pointed at, so a page of
 * them does not outweigh the names.
 */
export function ShareRowActions({
  share,
  onManage,
  onDelete,
}: {
  share: Share;
  onManage: (share: Share) => void;
  onDelete: (share: Share) => void;
}) {
  const live = shareState(share) === "live";

  return (
    <span className="flex justify-end gap-1 text-muted-foreground transition-colors group-hover/row:text-foreground group-focus-within/row:text-foreground">
      {live && (
        <Button
          aria-label={m.shares_open_aria({ code: share.code })}
          // On a phone the row itself opens the share
          className="max-md:hidden"
          nativeButton={false}
          render={<ShareLink rel="noopener" share={share} target="_blank" />}
          size="icon"
          variant="ghost"
        >
          <IconExternalLink />
        </Button>
      )}
      {live && (
        <Button
          aria-label={m.shares_manage_aria({ code: share.code })}
          onClick={() => onManage(share)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <IconAdjustmentsHorizontal />
        </Button>
      )}
      <Button
        aria-label={m.shares_delete_aria({ code: share.code })}
        onClick={() => onDelete(share)}
        size="icon"
        type="button"
        variant="ghost"
      >
        <IconTrash />
      </Button>
    </span>
  );
}
