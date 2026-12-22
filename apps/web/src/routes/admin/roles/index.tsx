import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";
import { Fragment, useState } from "react";

import {
  AdminTable,
  RowActions,
  RuledList,
} from "@/components/admin/admin-table";
import { ListError, ListSkeleton } from "@/components/admin/list-state";
import { ListBar } from "@/components/admin/section";
import { usePermissions, useRoles } from "@/hooks/admin/use-roles";
import {
  HIGH_RISK_PERMISSIONS,
  PERMISSIONS,
  hasPermission,
  permissionLabel,
  roleDescription,
  roleLabel,
} from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

import { DeleteRoleDialog } from "./-components/delete-role-dialog";
import { RoleEditorDialog } from "./-components/role-editor-dialog";

type Role = components["schemas"]["RoleResponse"];

export const Route = createFileRoute("/admin/roles/")({
  beforeLoad: ({ context, location }) =>
    requirePermission(
      context.queryClient,
      location.href,
      PERMISSIONS.rolesRead
    ),
  component: RolesComponent,
  staticData: { title: m.roles_page_title },
});

function RolesComponent() {
  const roles = useRoles();
  const permissions = usePermissions();
  const { data: account } = useSession();

  const [editing, setEditing] = useState<Role | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canWrite = hasPermission(account, PERMISSIONS.rolesWrite);
  const grantable = new Set(account?.permissions);

  const openEditor = (role: Role | null) => {
    setEditing(role);
    setEditorOpen(true);
  };

  const openDelete = (role: Role) => {
    setDeleting(role);
    setDeleteOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        <ListBar summary={m.roles_builtin_note()}>
          {canWrite && (
            <Button onClick={() => openEditor(null)} type="button">
              <IconPlus />
              {m.roles_add()}
            </Button>
          )}
        </ListBar>
        {roles.isPending && <ListSkeleton rows={4} />}
        {roles.isError && (
          <ListError
            isRetrying={roles.isFetching}
            message={m.roles_load_error()}
            onRetry={() => roles.refetch()}
          />
        )}
        {roles.data && (
          <>
            <RuledList className="md:hidden">
              {roles.data.map((role) => (
                <RoleRow
                  key={role.id}
                  onDelete={canWrite ? () => openDelete(role) : null}
                  onEdit={canWrite ? () => openEditor(role) : null}
                  role={role}
                />
              ))}
            </RuledList>
            <div className="hidden md:block">
              <RolesTable
                onDelete={canWrite ? openDelete : null}
                onEdit={canWrite ? openEditor : null}
                roles={roles.data}
              />
            </div>
          </>
        )}
      </div>

      {canWrite && (
        <RoleEditorDialog
          allPermissions={permissions.data ?? []}
          grantable={grantable}
          onOpenChange={setEditorOpen}
          open={editorOpen}
          role={editing}
        />
      )}
      {canWrite && (
        <DeleteRoleDialog
          onOpenChange={setDeleteOpen}
          open={deleteOpen}
          role={deleting}
        />
      )}
    </>
  );
}

/** The `md` and up layout. */
function RolesTable({
  roles,
  onEdit,
  onDelete,
}: {
  roles: Role[];
  /** `null`: no `roles:write`, so no actions column. */
  onEdit: ((role: Role) => void) | null;
  onDelete: ((role: Role) => void) | null;
}) {
  return (
    <AdminTable className="[&_td]:py-3 [&_td]:align-top">
      <TableHeader>
        <TableRow>
          <TableHead>{m.roles_col_name()}</TableHead>
          <TableHead className="text-right">{m.roles_col_members()}</TableHead>
          <TableHead>{m.roles_col_permissions()}</TableHead>
          {onEdit && <TableHead className="w-24" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {roles.map((role) => (
          <TableRow key={role.id}>
            {/* The description sits under the name and wraps: as its own
                nowrap column it took the width the permissions need. */}
            <TableCell className="w-64 min-w-48 whitespace-normal">
              <span className="flex flex-col gap-0.5">
                <RoleName role={role} />
                {roleDescription(role) && (
                  <span className="text-pretty text-muted-foreground text-xs">
                    {roleDescription(role)}
                  </span>
                )}
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {role.members}
            </TableCell>
            <TableCell className="whitespace-normal">
              <PermissionNames permissions={role.permissions} />
            </TableCell>
            {onEdit && onDelete && (
              <TableCell>
                <RowActions className="-my-1.5">
                  <RoleActions
                    onDelete={() => onDelete(role)}
                    onEdit={() => onEdit(role)}
                    role={role}
                  />
                </RowActions>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </AdminTable>
  );
}

/** The narrow-screen layout: name and actions, description, then what it permits. */
function RoleRow({
  role,
  onEdit,
  onDelete,
}: {
  role: Role;
  onEdit: (() => void) | null;
  onDelete: (() => void) | null;
}) {
  const description = roleDescription(role);

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-muted-foreground text-xs">
          <p className="text-foreground text-sm">
            <RoleName role={role} />
          </p>
          {description && <p className="text-pretty">{description}</p>}
          <p className="tabular-nums">
            {m.roles_member_count({ count: role.members })}
          </p>
        </div>
        {onEdit && onDelete && (
          <span className="-my-2 -mr-2 flex shrink-0 text-muted-foreground">
            <RoleActions onDelete={onDelete} onEdit={onEdit} role={role} />
          </span>
        )}
      </div>
      <PermissionNames permissions={role.permissions} />
    </li>
  );
}

function RoleName({ role }: { role: Role }) {
  return (
    <span className="font-medium">
      {roleLabel(role.name)}
      {role.is_system && (
        <span className="ml-2 font-normal text-muted-foreground text-xs">
          {m.roles_builtin_badge()}
        </span>
      )}
    </span>
  );
}

/**
 * What the role may do, as one sentence. The permissions that can do lasting harm are
 * in ink among the rest, so a role that holds one is told apart without a wall of tags.
 */
function PermissionNames({ permissions }: { permissions: readonly string[] }) {
  if (permissions.length === 0) {
    return (
      <span className="text-muted-foreground text-sm italic">
        {m.roles_no_permissions()}
      </span>
    );
  }
  return (
    <span className="block max-w-[90ch] text-pretty text-muted-foreground text-sm">
      {permissions.map((permission, index) => (
        <Fragment key={permission}>
          {index > 0 && ", "}
          {HIGH_RISK_PERMISSIONS.has(permission) ? (
            <strong
              className="font-medium text-foreground"
              title={m.roles_permission_high_risk()}
            >
              {permissionLabel(permission)}
            </strong>
          ) : (
            permissionLabel(permission)
          )}
        </Fragment>
      ))}
    </span>
  );
}

function RoleActions({
  role,
  onEdit,
  onDelete,
}: {
  role: Role;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <Button
        aria-label={m.roles_edit_aria({ name: role.name })}
        className="max-md:size-10"
        onClick={onEdit}
        size="icon"
        type="button"
        variant="ghost"
      >
        <IconPencil />
      </Button>
      <Button
        aria-label={m.roles_delete_aria({ name: role.name })}
        className="max-md:size-10"
        disabled={role.is_system}
        onClick={onDelete}
        size="icon"
        type="button"
        variant="ghost"
      >
        <IconTrash />
      </Button>
    </>
  );
}
