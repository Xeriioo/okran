import { useQueryClient } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { useState } from "react";

import type { FileRequest } from "@/hooks/use-requests";
import {
  MY_SHARES_KEY,
  SHARES_PAGE_SIZE,
  useMyShares,
} from "@/hooks/use-shares";
import * as m from "@/paraglide/messages";

import { ManageShareDialog } from "../../-components/manage-share-dialog";
import type { ManagedShare } from "../../-components/manage-share-dialog";
import { DeleteShareDialog } from "../../shares/-components/delete-share-dialog";
import type { Share } from "../../shares/-components/share-fields";
import { SharesPagination } from "../../shares/-components/shares-pagination";
import { toManaged } from "../../shares/-components/to-managed";
import { DepositRow } from "./deposit-row";
import { isOver } from "./request-state";

/** What came through one link, or through all of them, newest first. */
export function Deposits({
  noLinks,
  page,
  request,
}: {
  /** The account has not asked for anything yet. */
  noLinks: boolean;
  page: number;
  /** Left out for everything received. */
  request?: FileRequest;
}) {
  const offset = (page - 1) * SHARES_PAGE_SIZE;
  const shares = useMyShares(
    request ? { request: request.code } : "received",
    offset
  );
  const [deleting, setDeleting] = useState<Share[]>([]);
  const [managing, setManaging] = useState<ManagedShare | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: MY_SHARES_KEY });

  if (shares.isPending) {
    return <DepositsSkeleton />;
  }
  if (shares.isError) {
    return (
      <p className="p-5 text-destructive text-sm" role="alert">
        {m.shares_error()}
      </p>
    );
  }

  const rows = shares.data.data;
  const { total } = shares.data.meta;

  // Deleting the last row of the last page leaves it empty
  if (rows.length === 0 && page > 1) {
    return (
      <Navigate
        replace
        search={(current) => ({
          ...current,
          page: Math.max(1, Math.ceil(total / SHARES_PAGE_SIZE)),
        })}
        to="/received"
      />
    );
  }
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 px-6 py-14 text-center text-sm">
        <p>{noLinks ? m.received_no_links() : m.received_empty()}</p>
        {noLinks && (
          <p className="text-muted-foreground">{m.received_no_links_hint()}</p>
        )}
        {request && !isOver(request) && (
          <p className="text-muted-foreground">{m.received_empty_link()}</p>
        )}
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y">
        {rows.map((share) => (
          <DepositRow
            key={share.id}
            onDelete={(row) => setDeleting([row])}
            onManage={(row) => {
              setManaging(toManaged(row));
              setManageOpen(true);
            }}
            share={share}
            showRequest={!request}
          />
        ))}
      </ul>
      {total > SHARES_PAGE_SIZE && (
        <div className="border-t px-4 py-3 sm:px-5">
          <SharesPagination offset={offset} page={page} total={total} />
        </div>
      )}
      <DeleteShareDialog
        onDeleted={(codes) =>
          setDeleting((current) =>
            current.filter((share) => !codes.includes(share.code))
          )
        }
        onOpenChange={(open) => {
          if (!open) {
            setDeleting([]);
          }
        }}
        shares={deleting}
      />
      <ManageShareDialog
        onDeleted={refresh}
        onOpenChange={setManageOpen}
        onSettingsChange={refresh}
        onWordsChange={refresh}
        open={manageOpen}
        share={managing}
      />
    </>
  );
}

/** It waits a moment, since most lists arrive before anyone would see it. */
function DepositsSkeleton() {
  return (
    <div className="fade-in animate-in fill-mode-both divide-y delay-300 duration-300">
      <output className="sr-only">{m.shares_loading()}</output>
      {["w-28", "w-36", "w-24"].map((width) => (
        <div className="flex flex-col gap-3 px-5 py-4" key={width}>
          <Skeleton className={`h-3.5 ${width}`} />
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-[0.8125rem]" />
            <Skeleton className="h-3.5 w-48" />
          </div>
        </div>
      ))}
    </div>
  );
}
