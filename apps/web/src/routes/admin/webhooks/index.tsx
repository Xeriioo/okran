import { IconPlus } from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import { ListBar } from "@/components/admin/section";
import { CreateWebhookDialog } from "@/components/webhooks/create-webhook-dialog";
import { WebhookList } from "@/components/webhooks/webhook-list";
import { instanceWebhooks } from "@/hooks/admin/use-webhooks";
import { hasPermission, PERMISSIONS } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

export const Route = createFileRoute("/admin/webhooks/")({
  beforeLoad: ({ context, location }) =>
    requirePermission(
      context.queryClient,
      location.href,
      PERMISSIONS.settingsRead
    ),
  component: WebhooksComponent,
  staticData: { title: m.webhooks_page_title },
});

/**
 * The list is shared with the account page, where it is a stack of framed cards. Here
 * it takes the console's look: rows on hairlines, events as plain words, and an empty
 * state that starts where the first row would.
 */
const RULED = cn(
  "[&>ul]:space-y-0 [&>ul]:divide-y [&>ul]:border-y",
  "[&_li]:rounded-none [&_li]:border-0 [&_li]:px-0 [&_li]:py-3",
  "[&_li_[data-slot=badge]]:h-auto [&_li_[data-slot=badge]]:border-0 [&_li_[data-slot=badge]]:bg-transparent [&_li_[data-slot=badge]]:p-0 [&_li_[data-slot=badge]]:font-normal [&_li_[data-slot=badge]]:text-muted-foreground",
  "[&_li_[data-slot=badge]:not(:last-child)]:after:content-['·']",
  "[&>div]:items-start [&>div]:rounded-none [&>div]:border-x-0 [&>div]:border-b-0 [&>div]:border-solid [&>div]:px-0 [&>div]:py-4 [&>div>svg]:hidden"
);

/** Looking needs `settings:read`; adding and removing need `settings:write`. */
function WebhooksComponent() {
  const { data: account } = useSession();
  const [creating, setCreating] = useState(false);
  const canWrite = hasPermission(account, PERMISSIONS.settingsWrite);

  return (
    <div className="flex flex-col gap-3">
      <ListBar summary={m.webhooks_instance_description()}>
        {canWrite && (
          <Button onClick={() => setCreating(true)} type="button">
            <IconPlus />
            {m.webhooks_new()}
          </Button>
        )}
      </ListBar>
      <div className={RULED}>
        <WebhookList source={instanceWebhooks} canRemove={canWrite} />
      </div>
      {canWrite && (
        <CreateWebhookDialog
          source={instanceWebhooks}
          onOpenChange={setCreating}
          open={creating}
        />
      )}
    </div>
  );
}
