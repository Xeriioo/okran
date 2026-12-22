import {
  IconDots,
  IconGauge,
  IconHistory,
  IconPlayerPause,
  IconPlayerPlay,
  IconShieldCog,
  IconShieldOff,
  IconTrash,
  IconTrashX,
} from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@tessera/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@tessera/ui/components/dropdown-menu";
import { formatBytes } from "@tessera/ui/lib/format";

import type { AdminUser } from "@/lib/admin/accounts";
import { accountRoleLabel, isUnassigned } from "@/lib/admin/permissions";
import * as m from "@/paraglide/messages";

import type { UserAction } from "./user-action-dialog";

/**
 * What the signed-in user may do to this row's account. With nothing allowed,
 * the menu is not shown.
 */
export interface RowAbilities {
  /** The account id to open the audit log filtered to; `null` without `audit:read`. */
  auditActor: string | null;
  setRole: boolean;
  setQuota: boolean;
  disable: boolean;
  enable: boolean;
  removeShares: boolean;
  remove: boolean;
  /** Only where there is something to turn off (`mfa_enabled`). */
  resetMfa: boolean;
}

/**
 * Menu actions. The `UserAction` ones need confirmation; the rest open a dialog
 * or submit directly.
 */
export type RowAction = "enable" | "setQuota" | "setRole" | UserAction;

/**
 * The account's own quota and file limit, or `null` when it has neither and follows its
 * role. Unset (`null`) means the role's. `0` means unlimited for this account; that
 * differs from unset and must be visible.
 */
export function ownLimits(user: {
  quota_bytes?: number | null;
  max_file_bytes?: number | null;
}): string | null {
  const { max_file_bytes: maxFileBytes, quota_bytes: quotaBytes } = user;
  const limits: string[] = [];
  if (quotaBytes !== null && quotaBytes !== undefined) {
    limits.push(
      quotaBytes === 0
        ? m.users_quota_badge_unlimited()
        : m.users_quota_badge({ amount: formatBytes(quotaBytes) })
    );
  }
  if (maxFileBytes !== null && maxFileBytes !== undefined) {
    limits.push(
      maxFileBytes === 0
        ? m.users_file_badge_unlimited()
        : m.users_file_badge({ amount: formatBytes(maxFileBytes) })
    );
  }
  return limits.length > 0 ? limits.join(" · ") : null;
}

/**
 * The account's role. "Unassigned" and the guest role both permit nothing but are not
 * the same: for the first, nobody has decided yet, so it is set apart and says so.
 */
export function UserRole({ user }: { user: AdminUser }) {
  if (!isUnassigned(user)) {
    return accountRoleLabel(user);
  }
  return (
    <span className="text-muted-foreground">
      <span className="italic">{accountRoleLabel(user)}</span>
      {" · "}
      {m.users_not_decided()}
    </span>
  );
}

/** A suspended account's name steps back, and the word beside it says why. */
export function UserName({ user }: { user: AdminUser }) {
  if (user.state !== "disabled") {
    return <span className="truncate font-medium">{user.username}</span>;
  }
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <span className="truncate text-muted-foreground line-through decoration-muted-foreground/50">
        {user.username}
      </span>
      <span className="font-medium text-xs">{m.users_state_disabled()}</span>
    </span>
  );
}

export function UserRowMenu({
  username,
  abilities,
  onAction,
}: {
  username: string;
  abilities: RowAbilities;
  onAction: (action: RowAction) => void;
}) {
  const {
    auditActor,
    setRole,
    setQuota,
    disable,
    enable,
    resetMfa,
    removeShares,
    remove,
  } = abilities;
  // Everything above the separator: the account's settings, and its history.
  const hasManage = [
    setRole,
    setQuota,
    disable,
    enable,
    resetMfa,
    auditActor !== null,
  ].some(Boolean);
  if (!(hasManage || removeShares || remove)) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={m.users_row_menu_aria({ username })}
            className="max-md:size-10"
            size="icon"
            type="button"
            variant="ghost"
          />
        }
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {setRole && (
          <DropdownMenuItem onClick={() => onAction("setRole")}>
            <IconShieldCog />
            {m.users_menu_set_role()}
          </DropdownMenuItem>
        )}
        {setQuota && (
          <DropdownMenuItem onClick={() => onAction("setQuota")}>
            <IconGauge />
            {m.users_menu_set_quota()}
          </DropdownMenuItem>
        )}
        {disable && (
          <DropdownMenuItem onClick={() => onAction("disable")}>
            <IconPlayerPause />
            {m.users_menu_disable()}
          </DropdownMenuItem>
        )}
        {enable && (
          <DropdownMenuItem onClick={() => onAction("enable")}>
            <IconPlayerPlay />
            {m.users_menu_enable()}
          </DropdownMenuItem>
        )}
        {resetMfa && (
          <DropdownMenuItem onClick={() => onAction("resetMfa")}>
            <IconShieldOff />
            {m.users_menu_reset_mfa()}
          </DropdownMenuItem>
        )}
        {auditActor && (
          <DropdownMenuItem
            render={
              <Link search={{ actor: auditActor }} to="/admin/audit-log" />
            }
          >
            <IconHistory />
            {m.audit_view_log()}
          </DropdownMenuItem>
        )}
        {(removeShares || remove) && hasManage && <DropdownMenuSeparator />}
        {removeShares && (
          <DropdownMenuItem
            onClick={() => onAction("removeShares")}
            variant="destructive"
          >
            <IconTrashX />
            {m.users_menu_remove_shares()}
          </DropdownMenuItem>
        )}
        {remove && (
          <DropdownMenuItem
            onClick={() => onAction("delete")}
            variant="destructive"
          >
            <IconTrash />
            {m.users_menu_delete()}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
