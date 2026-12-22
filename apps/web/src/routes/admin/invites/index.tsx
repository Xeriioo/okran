import { IconKey, IconPlus, IconTrash } from "@tabler/icons-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { components } from "@tessera/api/schema";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";
import { z } from "zod";

import { ACTION, ROW_BUTTON } from "@/components/admin/controls";
import { IconTile } from "@/components/admin/icon-tile";
import { ItemRow, RowList } from "@/components/admin/item-row";
import { ListError, ListSkeleton } from "@/components/admin/list-state";
import { ListBar, Surface } from "@/components/admin/section";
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

/** The code cannot be read back, so the list and revoke dialog recognise an invite by its note. */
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
      <Surface className="gap-1">
        <ListBar
          summary={
            invites.data?.length === 0
              ? m.invites_empty()
              : invites.data &&
                m.admin_list_total({ total: invites.data.length })
          }
        >
          {canCreate && (
            <Button
              className={ACTION}
              onClick={() => setCreatingHere(true)}
              type="button"
            >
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
        {invites.data && invites.data.length > 0 && (
          <RowList>
            {invites.data.map((invite) => (
              <InviteRow
                invite={invite}
                key={invite.id}
                onRevoke={canRevoke ? () => setRevoking(invite) : null}
              />
            ))}
          </RowList>
        )}
      </Surface>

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

/** The note, until when it works, and how much of it is left. A dead code fades and says so. */
function InviteRow({
  invite,
  onRevoke,
}: {
  invite: Invite;
  /** `null`: no `invites:delete`, so no revoke button. */
  onRevoke: (() => void) | null;
}) {
  const formatDate = useDateTimeFormatter();
  const expiry = invite.expires_at
    ? m.invites_expires_on({ date: formatDate(invite.expires_at) })
    : m.common_never_expires();

  return (
    <ItemRow
      actions={
        // Dead invites too: revoking deletes the row, and used-up ones are not
        // cleared automatically.
        onRevoke && (
          <Button
            aria-label={m.invites_revoke_aria({ label: inviteLabel(invite) })}
            className={ROW_BUTTON}
            onClick={onRevoke}
            size="icon"
            type="button"
            variant="ghost"
          >
            <IconTrash />
          </Button>
        )
      }
      detail={
        invite.active ? expiry : `${m.invites_status_inactive()} · ${expiry}`
      }
      tile={
        <IconTile className={invite.active ? undefined : "opacity-60"}>
          <IconKey />
        </IconTile>
      }
      title={
        <span
          className={cn(
            !(invite.active && invite.note) && "text-muted-foreground"
          )}
        >
          {inviteLabel(invite)}
        </span>
      }
      trailing={m.invites_usage({ max: invite.max_uses, used: invite.used })}
    />
  );
}
