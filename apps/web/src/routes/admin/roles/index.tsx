import {
  IconPencil,
  IconPlus,
  IconShield,
  IconTrash,
} from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { Fragment, useState } from "react";

import { ACTION, ROW_BUTTON } from "@/components/admin/controls";
import { IconTile } from "@/components/admin/icon-tile";
import { ItemRow, RowList } from "@/components/admin/item-row";
import { ListError, ListSkeleton } from "@/components/admin/list-state";
import { ListBar, Surface } from "@/components/admin/section";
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
      <Surface className="gap-1">
        <ListBar summary={m.roles_builtin_note()}>
          {canWrite && (
            <Button
              className={ACTION}
              onClick={() => openEditor(null)}
              type="button"
            >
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
          <RowList>
            {roles.data.map((role) => (
              <RoleRow
                key={role.id}
                onDelete={canWrite ? () => openDelete(role) : null}
                onEdit={canWrite ? () => openEditor(role) : null}
                role={role}
              />
            ))}
          </RowList>
        )}
      </Surface>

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

/** Name and members, what the role is for, then what it permits. */
function RoleRow({
  role,
  onEdit,
  onDelete,
}: {
  role: Role;
  /** `null`: no `roles:write`, so no actions. */
  onEdit: (() => void) | null;
  onDelete: (() => void) | null;
}) {
  const facts = [
    role.is_system && m.roles_builtin_badge(),
    m.roles_member_count({ count: role.members }),
  ].filter(Boolean);
  const description = roleDescription(role);

  return (
    <ItemRow
      actions={
        onEdit &&
        onDelete && (
          <>
            <Button
              aria-label={m.roles_edit_aria({ name: role.name })}
              className={ROW_BUTTON}
              onClick={onEdit}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconPencil />
            </Button>
            {/* A built-in role cannot go: the line above the list says so, and the
                button leaves its place empty instead of standing there greyed out. */}
            <Button
              aria-label={m.roles_delete_aria({ name: role.name })}
              className={cn(
                ROW_BUTTON,
                role.is_system && "invisible max-sm:hidden"
              )}
              disabled={role.is_system}
              onClick={onDelete}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconTrash />
            </Button>
          </>
        )
      }
      detail={facts.join(" · ")}
      tile={
        <IconTile>
          <IconShield />
        </IconTile>
      }
      title={roleLabel(role.name)}
    >
      <div className="mt-1 flex max-w-[90ch] flex-col gap-1 text-pretty text-muted-foreground text-sm">
        {description && <p className="text-foreground">{description}</p>}
        <PermissionNames permissions={role.permissions} />
      </div>
    </ItemRow>
  );
}

/**
 * What the role may do, as one sentence. The permissions that can do lasting harm are
 * in ink among the rest, so a role that holds one is told apart without a wall of tags.
 */
function PermissionNames({ permissions }: { permissions: readonly string[] }) {
  if (permissions.length === 0) {
    return <p>{m.roles_no_permissions()}</p>;
  }
  return (
    <p>
      {permissions.map((permission, index) => (
        <Fragment key={permission}>
          {index > 0 && ", "}
          {HIGH_RISK_PERMISSIONS.has(permission) ? (
            <strong
              className="font-normal text-foreground"
              title={m.roles_permission_high_risk()}
            >
              {permissionLabel(permission)}
            </strong>
          ) : (
            permissionLabel(permission)
          )}
        </Fragment>
      ))}
    </p>
  );
}
