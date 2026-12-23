import {
  IconCheck,
  IconCircleDashed,
  IconCopy,
  IconExternalLink,
  IconLock,
  IconLockOpen,
  IconTrash,
} from "@tabler/icons-react";
import { Button, buttonVariants } from "@tessera/ui/components/button";
import { toast } from "@tessera/ui/components/toast";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import { MailLink } from "@/components/mail-link";
import { usePatchRequest } from "@/hooks/use-requests";
import type { FileRequest } from "@/hooks/use-requests";
import { apiErrorMessage } from "@/lib/api-error";
import { copyText } from "@/lib/copy-text";
import { expiryLabel, isExpired } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { isFull, isOver } from "./request-state";

/** What was asked for, where the link stands, and what can be done with it. */
export function RequestHeading({
  onDelete,
  request,
}: {
  onDelete: () => void;
  request: FileRequest;
}) {
  return (
    <>
      <header className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="font-medium text-base leading-snug wrap-anywhere">
            {request.title}
          </h2>
          <p className="flex flex-wrap gap-x-2.5 text-muted-foreground text-sm tabular-nums">
            {request.deposit_count > 0 && (
              <span>
                {m.request_received({ count: request.deposit_count })}
              </span>
            )}
            <span>
              {request.closed && !isExpired(request.expires_at)
                ? m.request_state_closed()
                : expiryLabel(request.expires_at)}
            </span>
          </p>
          {request.message && (
            <p className="mt-2 max-w-prose whitespace-pre-line text-pretty text-sm leading-relaxed wrap-anywhere">
              {request.message}
            </p>
          )}
          {request.items.length > 0 && <ExpectedList items={request.items} />}
        </div>
        <RequestActions onDelete={onDelete} request={request} />
      </header>
      {!isOver(request) && (
        <MailLink
          className="px-4 pb-4 empty:hidden sm:px-5 sm:pb-5"
          link={{ code: request.code, kind: "request" }}
        />
      )}
    </>
  );
}

/** What was expected, ticked as it arrives. */
function ExpectedList({ items }: { items: FileRequest["items"] }) {
  return (
    <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
      {items.map(({ name, received }) => (
        <li
          className={cn(
            "flex min-w-0 items-center gap-2",
            !received && "text-muted-foreground"
          )}
          key={name}
        >
          {received ? (
            <IconCheck
              aria-hidden="true"
              className="size-4 shrink-0 text-success"
              stroke={2}
            />
          ) : (
            <IconCircleDashed
              aria-hidden="true"
              className="size-4 shrink-0"
              stroke={1.6}
            />
          )}
          <span className="truncate">{name}</span>
          <span className="sr-only">
            {received ? m.request_item_received() : m.request_item_missing()}
          </span>
        </li>
      ))}
    </ul>
  );
}

function RequestActions({
  onDelete,
  request,
}: {
  onDelete: () => void;
  request: FileRequest;
}) {
  const patch = usePatchRequest();
  const canToggle = !(isExpired(request.expires_at) || isFull(request));
  const toggleLabel = request.closed ? m.request_reopen() : m.request_close();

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

  return (
    <div className="flex shrink-0 items-center gap-1">
      {!isOver(request) && (
        <>
          <CopyLink path={request.path} />
          <a
            aria-label={m.shares_open_aria({ code: request.code })}
            className={buttonVariants({ size: "icon", variant: "ghost" })}
            href={request.path}
            rel="noopener"
            target="_blank"
            title={m.shares_open_aria({ code: request.code })}
          >
            <IconExternalLink />
          </a>
        </>
      )}
      {canToggle && (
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
        onClick={onDelete}
        size="icon"
        title={m.common_delete()}
        type="button"
        variant="ghost"
      >
        <IconTrash />
      </Button>
    </div>
  );
}

export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (await copyText(new URL(path, window.location.origin).toString())) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <Button onClick={handleCopy} type="button" variant="outline">
      {copied ? <IconCheck /> : <IconCopy />}
      {m.manage_share_copy_link()}
    </Button>
  );
}
