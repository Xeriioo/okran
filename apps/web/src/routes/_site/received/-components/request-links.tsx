import { IconInbox, IconPlus } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";

import type { FileRequest } from "@/hooks/use-requests";
import { expiryLabel } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { ALL_RECEIVED, isOver } from "./request-state";

/** The links that ask for files, each leading to what came through it. */
export function RequestLinks({
  requests,
  selected,
}: {
  requests: FileRequest[];
  /** The code of the open one, or `ALL_RECEIVED`. */
  selected: string;
}) {
  return (
    <nav aria-label={m.received_section_links()}>
      <ul className="flex flex-col gap-0.5">
        <li>
          <LinkRow active={selected === ALL_RECEIVED} code={ALL_RECEIVED}>
            <IconInbox
              aria-hidden="true"
              className="size-4.5 shrink-0 text-muted-foreground"
              stroke={1.6}
            />
            <span className="text-sm">{m.received_all()}</span>
          </LinkRow>
        </li>
        {requests.map((request) => (
          <li key={request.code}>
            <LinkRow active={selected === request.code} code={request.code}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className={cn(
                    "truncate text-sm",
                    isOver(request) && "text-muted-foreground"
                  )}
                >
                  {request.title}
                </span>
                <span className="truncate text-muted-foreground text-xs">
                  {request.closed
                    ? m.request_state_closed()
                    : expiryLabel(request.expires_at)}
                </span>
              </span>
              <Count request={request} />
            </LinkRow>
          </li>
        ))}
      </ul>
      <Link
        className={buttonVariants({
          className: "mt-3 w-full",
          variant: "outline",
        })}
        search={{ tab: "request" }}
        to="/"
      >
        <IconPlus />
        {m.received_new_link()}
      </Link>
    </nav>
  );
}

function LinkRow({
  active,
  children,
  code,
}: {
  active: boolean;
  children: React.ReactNode;
  code: string;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-[0.8125rem] px-3 py-2 outline-none transition-colors hover:bg-tile/60 focus-visible:ring-2 focus-visible:ring-ring",
        // On a phone the list is a page of its own, so nothing in it is open
        active && "md:bg-tile"
      )}
      search={{ page: 1, request: code }}
      to="/received"
    >
      {children}
    </Link>
  );
}

/** How many came in, or how many of them are new while there are any. */
function Count({ request }: { request: FileRequest }) {
  if (request.unopened_count > 0) {
    return (
      <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 font-medium text-primary-foreground text-xs tabular-nums">
        {m.received_new_count({ count: request.unopened_count })}
      </span>
    );
  }
  if (request.deposit_count === 0) {
    return null;
  }
  return (
    <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
      <span className="sr-only">
        {m.request_received({ count: request.deposit_count })}
      </span>
      <span aria-hidden="true">{request.deposit_count}</span>
    </span>
  );
}
