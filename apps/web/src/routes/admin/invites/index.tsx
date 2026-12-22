import { IconPlus, IconTrash } from "@tabler/icons-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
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
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";
import { z } from "zod";

import {
  AdminTable,
  RowActions,
  RuledList,
} from "@/components/admin/admin-table";
import {
  ListEmpty,
  ListError,
  ListSkeleton,
} from "@/components/admin/list-state";
import { ListBar } from "@/components/admin/section";
import { useInvites } from "@/hooks/admin/use-invites";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { hasPermission, PERMISSIONS } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

import { CreateInviteDialog } from "./-components/create-invite-dialog";
import { RevokeInviteDialog } from "./-components/revoke-invite-dialog";

type Invite = components["schemas"]["InviteResponse"];

/** `?create` opens the create dialog on arrival, for the command menu's "Create invite". */
const invitesSearchSchema = z.object({
  // oxlint-disable-next-line promise/prefer-await-to-then -- zod's catch, not a Promise's
  create: z.boolean().optional().catch(false),
});

export const Route = createFileRoute("/admin/invites/")({
  beforeLoad: ({ context, location }) =>
    requirePermission(
      context.queryClient,
      location.href,
      PERMISSIONS.invitesRead
    ),
  component: InvitesComponent,
  staticData: { title: m.invites_page_title },
  validateSearch: invitesSearchSchema,
});

/** The code cannot be read back, so the table and revoke dialog recognise an invite by its note. */
function inviteLabel(invite: Invite): string {
  return invite.note ?? m.invites_unnamed();
}

function InvitesComponent() {
  const invites = useInvites();
  const { data: account } = useSession();
  const { create } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [creatingHere, setCreatingHere] = useState(false);
  const [revoking, setRevoking] = useState<Invite | null>(null);

  const canCreate = hasPermission(account, PERMISSIONS.invitesCreate);
  const canRevoke = hasPermission(account, PERMISSIONS.invitesDelete);
  const creating = creatingHere || (create === true && canCreate);

  // Closing drops `?create` too, so going back does not reopen the dialog.
  const handleCreatingChange = (open: boolean) => {
    setCreatingHere(open);
    if (!open && create) {
      navigate({ replace: true, search: {} });
    }
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        <ListBar
          summary={
            invites.data &&
            invites.data.length > 0 &&
            m.admin_list_total({ total: invites.data.length })
          }
        >
          {canCreate && (
            <Button onClick={() => setCreatingHere(true)} type="button">
              <IconPlus />
              {m.invites_create_button()}
            </Button>
          )}
        </ListBar>
        {invites.isPending && <ListSkeleton rows={3} />}
        {invites.isError && (
          <ListError
            isRetrying={invites.isFetching}
            message={m.invites_load_error()}
            onRetry={() => invites.refetch()}
          />
        )}
        {invites.data?.length === 0 && (
          <ListEmpty>{m.invites_empty()}</ListEmpty>
        )}
        {invites.data && invites.data.length > 0 && (
          <>
            <RuledList className="md:hidden">
              {invites.data.map((invite) => (
                <InviteRow
                  invite={invite}
                  key={invite.id}
                  onRevoke={canRevoke ? () => setRevoking(invite) : null}
                />
              ))}
            </RuledList>
            <div className="hidden md:block">
              <InvitesTable
                invites={invites.data}
                onRevoke={canRevoke ? setRevoking : null}
              />
            </div>
          </>
        )}
      </div>

      {canCreate && (
        <CreateInviteDialog
          onOpenChange={handleCreatingChange}
          open={creating}
        />
      )}
      {canRevoke && (
        <RevokeInviteDialog
          invite={revoking}
          label={revoking ? inviteLabel(revoking) : ""}
          onOpenChange={(open) => {
            if (!open) {
              setRevoking(null);
            }
          }}
        />
      )}
    </>
  );
}

/** The `md` and up layout. Codes that no longer admit anyone fade. */
function InvitesTable({
  invites,
  onRevoke,
}: {
  invites: Invite[];
  /** `null`: no `invites:delete`, so no revoke column. */
  onRevoke: ((invite: Invite) => void) | null;
}) {
  const formatDate = useDateTimeFormatter();

  return (
    <AdminTable>
      <TableHeader>
        <TableRow>
          <TableHead>{m.invites_col_note()}</TableHead>
          <TableHead className="text-right">{m.invites_col_usage()}</TableHead>
          <TableHead>{m.invites_col_expires()}</TableHead>
          <TableHead>{m.invites_col_status()}</TableHead>
          {onRevoke && <TableHead className="w-14" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {invites.map((invite) => (
          <TableRow
            className={cn(!invite.active && "text-muted-foreground")}
            key={invite.id}
          >
            <TableCell
              className={cn(
                "w-full min-w-40 max-w-0 truncate",
                invite.active && "font-medium",
                !invite.note && "text-muted-foreground italic"
              )}
            >
              {inviteLabel(invite)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {invite.used} / {invite.max_uses}
            </TableCell>
            <TableCell className="text-muted-foreground tabular-nums">
              {invite.expires_at
                ? formatDate(invite.expires_at)
                : m.common_never_expires()}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {inviteStatus(invite)}
            </TableCell>
            {onRevoke && (
              <TableCell>
                <RowActions>
                  <RevokeButton
                    invite={invite}
                    onClick={() => onRevoke(invite)}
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

/** The narrow-screen layout: the note, then how much of it is left. */
function InviteRow({
  invite,
  onRevoke,
}: {
  invite: Invite;
  onRevoke: (() => void) | null;
}) {
  const formatDate = useDateTimeFormatter();

  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-muted-foreground text-xs">
        <p
          className={cn(
            "truncate text-sm",
            invite.active && "font-medium text-foreground",
            !invite.note && "text-muted-foreground italic"
          )}
        >
          {inviteLabel(invite)}
        </p>
        <p className="tabular-nums">
          {m.invites_col_usage()} {invite.used} / {invite.max_uses}
          {" · "}
          {inviteStatus(invite)}
        </p>
        <p className="tabular-nums">
          {m.invites_col_expires()}{" "}
          {invite.expires_at
            ? formatDate(invite.expires_at)
            : m.common_never_expires()}
        </p>
      </div>
      {onRevoke && (
        <RevokeButton
          className="-mr-2 size-10 shrink-0 text-muted-foreground"
          invite={invite}
          onClick={onRevoke}
        />
      )}
    </li>
  );
}

function inviteStatus(invite: Invite): string {
  return invite.active
    ? m.invites_status_active()
    : m.invites_status_inactive();
}

/** Dead invites too: revoking deletes the row, and used-up ones are not cleared automatically. */
function RevokeButton({
  invite,
  onClick,
  className,
}: {
  invite: Invite;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      aria-label={m.invites_revoke_aria({ label: inviteLabel(invite) })}
      className={className}
      onClick={onClick}
      size="icon"
      type="button"
      variant="ghost"
    >
      <IconTrash />
    </Button>
  );
}
