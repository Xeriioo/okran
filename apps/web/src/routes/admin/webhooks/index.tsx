import { IconPlus } from "@tabler/icons-react";
import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import { ACTION } from "@/components/admin/controls";
import { ListBar, Surface } from "@/components/admin/section";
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
 * The list is shared with the account page. Here it takes the shape of the console's
 * `ItemRow`: the icon on a tile, the address in the type of a name, the events as plain
 * words, no rules, and an empty state that starts where the first row would.
 */
const ROWS = cn(
  "[&>ul]:divide-y-0 [&_li]:gap-x-3.5 [&_li]:py-2.5",
  "[&_li>span]:mt-0 [&_li>span]:flex [&_li>span]:size-10 [&_li>span]:items-center [&_li>span]:justify-center [&_li>span]:rounded-[0.8125rem] [&_li>span]:bg-tile [&_li>span>svg]:size-5 [&_li>span>svg]:stroke-[1.6]",
  "[&_li_p:first-child]:font-normal [&_li_p:first-child]:text-[0.9375rem] [&_li_p:last-child]:text-sm",
  "[&_[data-slot=badge]]:h-auto [&_[data-slot=badge]]:border-0 [&_[data-slot=badge]]:bg-transparent [&_[data-slot=badge]]:p-0 [&_[data-slot=badge]]:font-normal [&_[data-slot=badge]]:text-muted-foreground [&_[data-slot=badge]]:text-sm",
  "[&_[data-slot=badge]:not(:last-child)]:after:content-['·']",
  "[&_[data-slot=button]]:h-8.5 [&_[data-slot=button]]:rounded-[0.8125rem] [&_[data-slot=button]]:px-3 [&_[data-slot=button]]:font-normal [&_[data-slot=button]]:text-muted-foreground [&_[data-slot=button]]:text-sm [&_[data-slot=button]]:pointer-coarse:h-10 [&_[data-slot=button]_svg]:size-4!",
  "[&>div]:items-start [&>div]:px-0 [&>div]:py-3 [&>div>svg]:hidden"
);

/** Looking needs `settings:read`; adding and removing need `settings:write`. */
function WebhooksComponent() {
  const { data: account } = useSession();
  const [creating, setCreating] = useState(false);
  const canWrite = hasPermission(account, PERMISSIONS.settingsWrite);

  return (
    <Surface className="gap-1 max-sm:gap-3">
      <ListBar summary={m.webhooks_instance_description()}>
        {canWrite && (
          <Button
            className={ACTION}
            onClick={() => setCreating(true)}
            type="button"
          >
            <IconPlus />
            {m.webhooks_new()}
          </Button>
        )}
      </ListBar>
      <div className={ROWS}>
        <WebhookList source={instanceWebhooks} canRemove={canWrite} />
      </div>
      {canWrite && (
        <CreateWebhookDialog
          source={instanceWebhooks}
          onOpenChange={setCreating}
          open={creating}
        />
      )}
    </Surface>
  );
}
