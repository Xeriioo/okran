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
  IconUser,
  IconUserPause,
  IconUserShield,
  IconUserX,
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
import { createElement } from "react";

import { ROW_BUTTON } from "@/components/admin/controls";
import { IconTile } from "@/components/admin/icon-tile";
import type { AdminUser } from "@/lib/admin/accounts";
import { isDeletedAccount } from "@/lib/admin/accounts";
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

/** Roles that run the instance, whose tile sets them apart from its members. */
const STAFF_ROLES: ReadonlySet<string> = new Set(["admin", "owner"]);

function userIcon(user: AdminUser) {
  if (isDeletedAccount(user)) {
    return IconUserX;
  }
  if (user.state === "disabled") {
    return IconUserPause;
  }
  return user.roles.some((role) => STAFF_ROLES.has(role))
    ? IconUserShield
    : IconUser;
}

export function UserTile({ user }: { user: AdminUser }) {
  return (
    <IconTile className={user.state === "active" ? undefined : "opacity-60"}>
      {createElement(userIcon(user))}
    </IconTile>
  );
}

/** The tombstone's `gone-01K…` name means nothing to a person, so it is not shown. */
export function UserTitle({ user }: { user: AdminUser }) {
  if (isDeletedAccount(user)) {
    return (
      <span className="text-muted-foreground">{m.users_deleted_account()}</span>
    );
  }
  return (
    <span
      className={
        user.state === "disabled" ? "text-muted-foreground" : undefined
      }
    >
      {user.username}
    </span>
  );
}

/** The email, behind the word that says why a suspended account's name is faded. */
export function UserDetail({ user }: { user: AdminUser }) {
  if (isDeletedAccount(user)) {
    return null;
  }
  return (
    <>
      {user.state === "disabled" && (
        <>
          <span className="text-foreground">{m.users_state_disabled()}</span>
          {" · "}
        </>
      )}
      {user.email}
    </>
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
            className={ROW_BUTTON}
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
