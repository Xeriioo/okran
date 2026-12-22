import { ItemRow, RowList } from "@/components/admin/item-row";
import type { AdminUser } from "@/lib/admin/accounts";
import { isDeletedAccount } from "@/lib/admin/accounts";
import * as m from "@/paraglide/messages";

import type { RowAbilities, RowAction } from "./user-row-parts";
import {
  ownLimits,
  UserDetail,
  UserRole,
  UserRowMenu,
  UserTile,
  UserTitle,
} from "./user-row-parts";

/**
 * The narrow-screen layout: name and state first, since that is what an admin scans
 * for, then email, then role and limits. The menu is the same one as the table's.
 */
export function UsersList({
  users,
  abilitiesFor,
  onAction,
}: {
  users: AdminUser[];
  abilitiesFor: ((user: AdminUser) => RowAbilities) | null;
  onAction: (user: AdminUser, action: RowAction) => void;
}) {
  return (
    <RowList>
      {users.map((user) => (
        <UserRow
          abilities={abilitiesFor?.(user) ?? null}
          key={user.id}
          onAction={(action) => onAction(user, action)}
          user={user}
        />
      ))}
    </RowList>
  );
}

function UserRow({
  user,
  abilities,
  onAction,
}: {
  user: AdminUser;
  abilities: RowAbilities | null;
  onAction: (action: RowAction) => void;
}) {
  const deleted = isDeletedAccount(user);
  const limits = ownLimits(user);

  return (
    <ItemRow
      actions={
        abilities && (
          <UserRowMenu
            abilities={abilities}
            onAction={onAction}
            username={deleted ? m.users_deleted_account() : user.username}
          />
        )
      }
      className="items-center"
      detail={<UserDetail user={user} />}
      tile={<UserTile user={user} />}
      title={<UserTitle user={user} />}
    >
      {!deleted && (
        <p className="text-muted-foreground text-sm tabular-nums">
          <UserRole user={user} />
          {limits && ` · ${limits}`}
          {" · "}
          {m.users_permission_count({ count: user.permissions.length })}
        </p>
      )}
    </ItemRow>
  );
}
