import { IconArrowLeft } from "@tabler/icons-react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { buttonVariants } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";
import { z } from "zod";

import { PageHeader, PageShell } from "@/components/page-header";
import { PanelBase, PanelTop } from "@/components/panel";
import { useMyRequests } from "@/hooks/use-requests";
import type { FileRequest } from "@/hooks/use-requests";
import { requireAuth } from "@/lib/route-guard";
import * as m from "@/paraglide/messages";

import { DeleteRequestDialog } from "./-components/delete-request-dialog";
import { Deposits } from "./-components/deposits";
import { RequestHeading } from "./-components/request-heading";
import { RequestLinks } from "./-components/request-links";
import { ALL_RECEIVED } from "./-components/request-state";

const searchSchema = z.object({
  // oxlint-disable-next-line promise/prefer-await-to-then -- zod's catch, not a Promise's
  page: z.coerce.number().int().min(1).catch(1),
  /**
   * The open link's code, or `all`. Without it a wide screen shows everything
   * and a phone shows the list of links, which it has no room to keep beside.
   */
  // Coerced: a code of digits alone is read from the address as a number
  request: z.coerce.string().optional(),
});

export const Route = createFileRoute("/_site/received/")({
  beforeLoad: ({ context, location }) =>
    requireAuth(context.queryClient, location.href),
  component: ReceivedPage,
  validateSearch: searchSchema,
});

function ReceivedPage() {
  const { page, request: code } = Route.useSearch();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<FileRequest | null>(null);
  const { data, isError } = useMyRequests({ watch: true });
  const requests = data?.data ?? [];
  // A link deleted since, or somebody else's address: everything, then
  const request = requests.find((one) => one.code === code);
  const waiting = !(data || isError) && code && code !== ALL_RECEIVED;

  return (
    <PageShell>
      <PageHeader title={m.received_title()} />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
        <div className={cn("md:sticky md:top-20", code && "max-md:hidden")}>
          <RequestLinks
            requests={requests}
            selected={request?.code ?? ALL_RECEIVED}
          />
        </div>
        <section className={cn("min-w-0", !code && "max-md:hidden")}>
          <Link
            className={buttonVariants({
              className: "mb-3 -ml-2 text-muted-foreground md:hidden",
              variant: "ghost",
            })}
            search={{ page: 1 }}
            to="/received"
          >
            <IconArrowLeft />
            {m.received_back()}
          </Link>
          <PanelTop>
            {request ? (
              <RequestHeading
                key={request.code}
                onDelete={() => setDeleting(request)}
                request={request}
              />
            ) : (
              <header className="p-4 sm:p-5">
                <h2 className="font-medium text-base leading-snug">
                  {waiting ? " " : m.received_all()}
                </h2>
              </header>
            )}
          </PanelTop>
          <PanelBase className="gap-0 p-0 sm:p-0">
            {!waiting && (
              <Deposits
                key={request?.code ?? ALL_RECEIVED}
                noLinks={data?.data.length === 0}
                page={page}
                request={request}
              />
            )}
          </PanelBase>
        </section>
      </div>
      <DeleteRequestDialog
        onClose={() => setDeleting(null)}
        onDeleted={() =>
          navigate({
            search: { page: 1, request: ALL_RECEIVED },
            to: "/received",
          })
        }
        request={deleting}
      />
    </PageShell>
  );
}
