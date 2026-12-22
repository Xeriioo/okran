import {
  IconCheck,
  IconCopy,
  IconLock,
  IconLockOpen,
  IconTrash,
} from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@tessera/ui/components/responsive-dialog";
import { toast } from "@tessera/ui/components/toast";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import {
  useDeleteRequest,
  useMyRequests,
  usePatchRequest,
} from "@/hooks/use-requests";
import type { FileRequest } from "@/hooks/use-requests";
import { apiErrorMessage } from "@/lib/api-error";
import { copyText } from "@/lib/copy-text";
import { expiryLabel, isExpired } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { FileTile } from "../../-components/file-tile";

/**
 * The request links of the account, above what came through them. Nothing is
 * drawn without any, so the page is only about shares until one is made.
 */
export function MyRequests() {
  const requests = useMyRequests();
  const [deleting, setDeleting] = useState<FileRequest | null>(null);
  const rows = requests.data?.data ?? [];

  if (rows.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="my-requests" className="mb-8">
      <h2 className="mb-3 font-medium text-sm" id="my-requests">
        {m.requests_title()}
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {rows.map((request) => (
          <RequestRow
            key={request.code}
            onDelete={setDeleting}
            request={request}
          />
        ))}
      </ul>
      <DeleteRequestDialog
        onClose={() => setDeleting(null)}
        request={deleting}
      />
    </section>
  );
}

function RequestRow({
  onDelete,
  request,
}: {
  onDelete: (request: FileRequest) => void;
  request: FileRequest;
}) {
  const [copied, setCopied] = useState(false);
  const patch = usePatchRequest();
  const expired = isExpired(request.expires_at);
  const full =
    typeof request.max_deposits === "number" &&
    request.deposit_count >= request.max_deposits;
  const over = expired || full || request.closed;

  const handleCopy = async () => {
    const url = new URL(request.path, window.location.origin).toString();
    if (await copyText(url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleToggle = () =>
    patch.mutate(
      { closed: !request.closed, code: request.code },
      {
        onError: (error) =>
          toast.add({
            description: apiErrorMessage(error, m.common_try_again()),
            title: m.upload_result_update_failed(),
            type: "error",
          }),
      }
    );

  const toggleLabel = request.closed ? m.request_reopen() : m.request_close();

  return (
    <li className="group/row flex items-center gap-3.5 py-2.5 pr-2 pl-4">
      <FileTile
        className={cn("size-9 rounded-[0.75rem]", over && "opacity-60")}
        mark="request"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <a
          className={cn(
            "w-fit max-w-full truncate text-sm underline-offset-4 hover:underline",
            over ? "text-muted-foreground" : "font-medium"
          )}
          href={request.path}
        >
          {request.title}
        </a>
        <p className="flex flex-wrap gap-x-2.5 text-muted-foreground text-xs tabular-nums">
          <span>
            {request.deposit_count === 0
              ? m.request_nothing_yet()
              : m.request_received({ count: request.deposit_count })}
          </span>
          <span>
            {request.closed && !expired
              ? m.request_state_closed()
              : expiryLabel(request.expires_at)}
          </span>
        </p>
      </div>
      <span className="flex shrink-0 gap-1 text-muted-foreground transition-colors group-hover/row:text-foreground group-focus-within/row:text-foreground">
        {!over && (
          <Button
            aria-label={m.manage_share_copy_link()}
            onClick={handleCopy}
            size="icon"
            title={m.manage_share_copy_link()}
            type="button"
            variant="ghost"
          >
            {copied ? <IconCheck /> : <IconCopy />}
          </Button>
        )}
        {!(expired || full) && (
          <Button
            aria-label={toggleLabel}
            disabled={patch.isPending}
            onClick={handleToggle}
            size="icon"
            title={toggleLabel}
            type="button"
            variant="ghost"
          >
            {request.closed ? <IconLockOpen /> : <IconLock />}
          </Button>
        )}
        <Button
          aria-label={m.common_delete()}
          onClick={() => onDelete(request)}
          size="icon"
          title={m.common_delete()}
          type="button"
          variant="ghost"
        >
          <IconTrash />
        </Button>
      </span>
    </li>
  );
}

function DeleteRequestDialog({
  onClose,
  request,
}: {
  onClose: () => void;
  request: FileRequest | null;
}) {
  const remove = useDeleteRequest();

  const handleConfirm = () => {
    if (request) {
      remove.mutate(request.code, { onSuccess: onClose });
    }
  };
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      remove.reset();
      onClose();
    }
  };

  return (
    <ResponsiveDialog
      alert
      onOpenChange={handleOpenChange}
      open={request !== null}
    >
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>
            {m.request_delete_title()}
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            {m.request_delete_description()}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {remove.isError && (
          <p className="text-destructive text-sm" role="alert">
            {apiErrorMessage(remove.error, m.common_try_again())}
          </p>
        )}
        <ResponsiveDialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
            {m.common_cancel()}
          </Button>
          <Button
            disabled={remove.isPending}
            onClick={handleConfirm}
            type="button"
            variant="destructive"
          >
            {remove.isPending ? m.common_deleting() : m.common_delete()}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
