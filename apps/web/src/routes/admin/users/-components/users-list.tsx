import { RuledList } from "@/components/admin/admin-table";
import type { AdminUser } from "@/lib/admin/accounts";
import { isDeletedAccount } from "@/lib/admin/accounts";
import * as m from "@/paraglide/messages";

import type { RowAbilities, RowAction } from "./user-row-parts";
import { ownLimits, UserName, UserRole, UserRowMenu } from "./user-row-parts";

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
    <RuledList>
      {users.map((user) => (
        <UserRow
          abilities={abilitiesFor?.(user) ?? null}
          key={user.id}
          onAction={(action) => onAction(user, action)}
          user={user}
        />
      ))}
    </RuledList>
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
    <li className="flex items-center gap-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-muted-foreground text-xs">
        <p className="flex text-foreground text-sm">
          {deleted ? (
            <span className="text-muted-foreground italic">
              {m.users_deleted_account()}
            </span>
          ) : (
            <UserName user={user} />
          )}
        </p>
        {!deleted && (
          <>
            <p className="truncate">{user.email}</p>
            <p className="tabular-nums">
              <UserRole user={user} />
              {limits && ` · ${limits}`}
              {" · "}
              {m.users_permission_count({ count: user.permissions.length })}
            </p>
          </>
        )}
      </div>
      {abilities && (
        <span className="-mr-2 shrink-0 text-muted-foreground">
          <UserRowMenu
            abilities={abilities}
            onAction={onAction}
            username={deleted ? m.users_deleted_account() : user.username}
          />
        </span>
      )}
    </li>
  );
}
