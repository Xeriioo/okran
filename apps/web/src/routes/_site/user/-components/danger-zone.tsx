import { IconLogout, IconRefresh } from "@tabler/icons-react";
import { useNavigate } from "@tanstack/react-router";
import { useLogout } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { toast } from "@tessera/ui/components/toast";
import type * as React from "react";

import { useRevokeOtherSessions } from "@/hooks/use-sessions";
import * as m from "@/paraglide/messages";

import { DeleteAccountButton } from "./delete-account-dialog";

export function DangerZone() {
  const logout = useLogout();
  const navigate = useNavigate();
  const revokeOthers = useRevokeOtherSessions();

  const handleRevokeOthers = () => {
    revokeOthers.mutate(undefined, {
      onError: () =>
        toast.add({
          description: m.common_try_again(),
          title: m.user_sessions_revoke_failed(),
          type: "error",
        }),
      onSuccess: () =>
        toast.add({
          title: m.user_sessions_revoke_others_done(),
          type: "success",
        }),
    });
  };

  return (
    <section
      aria-label={m.user_danger_title()}
      className="divide-y rounded-lg border bg-card"
    >
      <DangerAction
        action={
          <Button
            disabled={revokeOthers.isPending}
            onClick={handleRevokeOthers}
            size="sm"
            type="button"
            variant="outline"
          >
            <IconRefresh size={16} />
            {m.user_danger_revoke_action()}
          </Button>
        }
        description={m.user_danger_revoke_description()}
        title={m.user_danger_revoke_title()}
      />
      <DangerAction
        action={
          <Button
            disabled={logout.isPending}
            onClick={() =>
              // Back to the home page after signing out, as after deleting the account.
              logout.mutate(undefined, {
                onSuccess: () => navigate({ to: "/" }),
              })
            }
            size="sm"
            type="button"
            variant="outline"
          >
            <IconLogout size={16} />
            {m.user_danger_logout_action()}
          </Button>
        }
        description={m.user_danger_logout_description()}
        title={m.user_danger_logout_title()}
      />
      <DangerAction
        action={<DeleteAccountButton />}
        description={m.user_danger_delete_description()}
        title={m.user_danger_delete_title()}
      />
    </section>
  );
}

function DangerAction({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
      <div>
        <p className="font-medium text-sm">{title}</p>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      <div className="shrink-0">{action}</div>
    </div>
  );
}
