import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";

import {
  AdminTable,
  NameCell,
  RowActions,
} from "@/components/admin/admin-table";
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
          <TableHead>{m.users_col_role()}</TableHead>
          <TableHead className="pl-8!">{m.users_col_limits()}</TableHead>
          <TableHead className="pl-8! text-right">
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
              <TableCell className="w-full min-w-48 max-w-0">
                <NameCell
                  detail={<UserDetail user={user} />}
                  tile={<UserTile user={user} />}
                  title={<UserTitle user={user} />}
                />
              </TableCell>
              {/* A tombstone has no role or limits left to show. */}
              {deleted ? <TableCell colSpan={3} /> : <UserCells user={user} />}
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

function UserCells({ user }: { user: AdminUser }) {
  const limits = ownLimits(user);

  return (
    <>
      <TableCell>
        <UserRole user={user} />
      </TableCell>
      <TableCell className="pl-8! tabular-nums">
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
