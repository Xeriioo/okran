import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";

import { AdminTable, RowActions } from "@/components/admin/admin-table";
import type { AdminUser } from "@/lib/admin/accounts";
import { isDeletedAccount } from "@/lib/admin/accounts";
import * as m from "@/paraglide/messages";

import type { RowAbilities, RowAction } from "./user-row-parts";
import { ownLimits, UserName, UserRole, UserRowMenu } from "./user-row-parts";

/** The `md` and up layout; `UsersList` is the phone one. */
export function UsersTable({
  users,
  abilitiesFor,
  onAction,
}: {
  users: AdminUser[];
  /** `null` when the signed-in user can do nothing, which hides the actions column. */
  abilitiesFor: ((user: AdminUser) => RowAbilities) | null;
  onAction: (user: AdminUser, action: RowAction) => void;
}) {
  return (
    <AdminTable>
      <TableHeader>
        <TableRow>
          <TableHead>{m.users_col_account()}</TableHead>
          <TableHead>{m.users_col_email()}</TableHead>
          <TableHead>{m.users_col_role()}</TableHead>
          <TableHead>{m.users_col_limits()}</TableHead>
          <TableHead className="text-right">
            {m.users_col_permission_count()}
          </TableHead>
          {abilitiesFor && <TableHead className="w-14" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => {
          const deleted = isDeletedAccount(user);
          return (
            <TableRow key={user.id}>
              {deleted ? (
                // The tombstone's `gone-01K…` name means nothing to a person, and it
                // has no email, role or limits left to show.
                <TableCell
                  className="text-muted-foreground italic"
                  colSpan={DATA_COLUMNS}
                >
                  {m.users_deleted_account()}
                </TableCell>
              ) : (
                <UserCells user={user} />
              )}
              {abilitiesFor && (
                <TableCell>
                  <RowActions>
                    <UserRowMenu
                      abilities={abilitiesFor(user)}
                      onAction={(action) => onAction(user, action)}
                      username={
                        deleted ? m.users_deleted_account() : user.username
                      }
                    />
                  </RowActions>
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </AdminTable>
  );
}

/** Every column but the menu's. */
const DATA_COLUMNS = 5;

function UserCells({ user }: { user: AdminUser }) {
  const limits = ownLimits(user);

  return (
    <>
      <TableCell className="w-1/3 min-w-32 max-w-0">
        <span className="flex">
          <UserName user={user} />
        </span>
      </TableCell>
      <TableCell className="w-1/3 min-w-40 max-w-0 truncate text-muted-foreground">
        {user.email}
      </TableCell>
      <TableCell>
        <UserRole user={user} />
      </TableCell>
      <TableCell className="tabular-nums">
        {limits ?? (
          <span className="text-muted-foreground">
            {m.users_limits_from_role()}
          </span>
        )}
      </TableCell>
      <TableCell className="text-right text-muted-foreground tabular-nums">
        {user.permissions.length}
      </TableCell>
    </>
  );
}
