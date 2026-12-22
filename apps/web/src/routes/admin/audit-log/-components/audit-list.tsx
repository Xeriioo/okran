import {
  IconFile,
  IconHistory,
  IconKey,
  IconLogin2,
  IconSettings,
  IconShield,
  IconTicket,
  IconUser,
} from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";
import { cn } from "@tessera/ui/lib/utils";
import { createElement } from "react";

import { AdminTable } from "@/components/admin/admin-table";
import { CHIP } from "@/components/admin/controls";
import { IconTile } from "@/components/admin/icon-tile";
import { ROW_DETAIL, ROW_TITLE, RowList } from "@/components/admin/item-row";
import {
  ListEmpty,
  ListError,
  ListSkeleton,
} from "@/components/admin/list-state";
import type { useAuditEvents } from "@/hooks/admin/use-audit-events";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import {
  actionLabel,
  actorLabel,
  OUTCOME_LABELS,
  targetLabel,
} from "@/lib/admin/audit-events";
import type { AuditEvent, AuditOutcome } from "@/lib/admin/audit-events";
import * as m from "@/paraglide/messages";

type Events = ReturnType<typeof useAuditEvents>;

interface AuditListProps {
  events: Events;
  onSelect: (event: AuditEvent) => void;
}

export function AuditList({ events, onSelect }: AuditListProps) {
  if (events.isPending) {
    return <ListSkeleton rows={8} />;
  }
  if (events.isError) {
    return (
      <ListError
        isRetrying={events.isFetching}
        message={m.audit_load_error()}
        onRetry={() => events.refetch()}
      />
    );
  }

  const items = events.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return <ListEmpty>{m.audit_empty()}</ListEmpty>;
  }

  return (
    <>
      <RowList className="md:hidden">
        {items.map((event) => (
          <AuditRow event={event} key={event.id} onSelect={onSelect} />
        ))}
      </RowList>
      <div className="hidden md:block">
        <AuditTable items={items} onSelect={onSelect} />
      </div>
      <LoadMore events={events} />
    </>
  );
}

function LoadMore({ events }: { events: Events }) {
  if (!events.hasNextPage) {
    return null;
  }
  return (
    <Button
      className={cn(CHIP, "my-1 self-center")}
      disabled={events.isFetchingNextPage}
      onClick={() => events.fetchNextPage()}
      type="button"
      variant="outline"
    >
      {events.isFetchingNextPage ? m.common_loading() : m.audit_load_more()}
    </Button>
  );
}

/** Actions are named `kind.verb`, and the kind is what the tile shows. */
const KIND_ICONS = new Map([
  ["api_token", IconKey],
  ["audit", IconHistory],
  ["auth", IconLogin2],
  ["invite", IconTicket],
  ["role", IconShield],
  ["settings", IconSettings],
  ["user", IconUser],
]);

function EventTile({ event }: { event: AuditEvent }) {
  const kind = event.action.split(".").at(0) ?? "";
  return (
    <IconTile alert={event.outcome === "failure"}>
      {createElement(KIND_ICONS.get(kind) ?? IconFile)}
    </IconTile>
  );
}

/** Almost everything recorded succeeded, so that is only a quiet word; a failure is red. */
export function Outcome({
  outcome,
  className,
}: {
  outcome: string;
  className?: string;
}) {
  const known = outcome === "success" || outcome === "failure";
  return (
    <span
      className={cn(
        "font-normal",
        outcome === "failure" ? "text-destructive" : "text-muted-foreground",
        className
      )}
    >
      {known ? OUTCOME_LABELS[outcome as AuditOutcome]() : outcome}
    </span>
  );
}

/** Who did it, behind the word for a failure. Success is only read out. */
function Actor({ event }: { event: AuditEvent }) {
  const succeeded = event.outcome === "success";
  return (
    <>
      <span className={succeeded ? "sr-only" : undefined}>
        <Outcome outcome={event.outcome} />
        {" · "}
      </span>
      {actorLabel(event)}
    </>
  );
}

function AuditTable({
  items,
  onSelect,
}: {
  items: AuditEvent[];
  onSelect: (event: AuditEvent) => void;
}) {
  const formatDateTime = useDateTimeFormatter();

  return (
    <AdminTable>
      <TableHeader>
        <TableRow>
          <TableHead>{m.audit_col_action()}</TableHead>
          <TableHead>{m.audit_col_target()}</TableHead>
          <TableHead>{m.audit_col_ip()}</TableHead>
          <TableHead className="text-right">{m.audit_col_time()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((event) => (
          <TableRow
            className="cursor-pointer"
            key={event.id}
            onClick={() => onSelect(event)}
          >
            <TableCell>
              <span className="flex items-center gap-3.5">
                <EventTile event={event} />
                <span className="flex min-w-0 flex-col items-start">
                  {/* A real button inside the row, so the keyboard reaches it too. */}
                  <button
                    className={cn(
                      ROW_TITLE,
                      "rounded-sm text-left underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    )}
                    onClick={(click) => {
                      click.stopPropagation();
                      onSelect(event);
                    }}
                    type="button"
                  >
                    {actionLabel(event.action)}
                  </button>
                  <span className={cn(ROW_DETAIL, "max-w-64")}>
                    <Actor event={event} />
                  </span>
                </span>
              </span>
            </TableCell>
            <TableCell className="w-full min-w-40 max-w-0 truncate font-mono text-[0.8125rem] text-muted-foreground">
              {targetLabel(event)}
            </TableCell>
            <TableCell className="font-mono text-[0.8125rem] text-muted-foreground">
              {event.ip_address}
            </TableCell>
            <TableCell className="text-right text-muted-foreground tabular-nums">
              {formatDateTime(event.occurred_at)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </AdminTable>
  );
}

function AuditRow({
  event,
  onSelect,
}: {
  event: AuditEvent;
  onSelect: (event: AuditEvent) => void;
}) {
  const formatDateTime = useDateTimeFormatter();
  const target = targetLabel(event);

  return (
    <li>
      <button
        className="-mx-2.5 flex w-[calc(100%+1.25rem)] items-center gap-3.5 rounded-[0.8125rem] px-2.5 py-2.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted/50"
        onClick={() => onSelect(event)}
        type="button"
      >
        <EventTile event={event} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={ROW_TITLE}>{actionLabel(event.action)}</span>
          <span className={ROW_DETAIL}>
            <Actor event={event} /> · {formatDateTime(event.occurred_at)}
          </span>
          {target && (
            <span className="truncate font-mono text-[0.8125rem] text-muted-foreground">
              {target}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
