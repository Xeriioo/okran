import { Button } from "@tessera/ui/components/button";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tessera/ui/components/table";
import { cn } from "@tessera/ui/lib/utils";

import { AdminTable, RuledList } from "@/components/admin/admin-table";
import {
  ListEmpty,
  ListError,
  ListSkeleton,
} from "@/components/admin/list-state";
import { ALERT_TEXT } from "@/components/admin/tone";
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
    <div className="flex flex-col gap-3">
      <RuledList className="md:hidden">
        {items.map((event) => (
          <AuditRow event={event} key={event.id} onSelect={onSelect} />
        ))}
      </RuledList>
      <div className="hidden md:block">
        <AuditTable items={items} onSelect={onSelect} />
      </div>
      <LoadMore events={events} />
    </div>
  );
}

function LoadMore({ events }: { events: Events }) {
  if (!events.hasNextPage) {
    return null;
  }
  return (
    <Button
      className="self-start"
      disabled={events.isFetchingNextPage}
      onClick={() => events.fetchNextPage()}
      type="button"
      variant="outline"
    >
      {events.isFetchingNextPage ? m.common_loading() : m.audit_load_more()}
    </Button>
  );
}

/** Almost everything recorded succeeded, so that is only a quiet word; a failure stands out. */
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
        outcome === "failure"
          ? ["font-medium", ALERT_TEXT]
          : "font-normal text-muted-foreground",
        className
      )}
    >
      {known ? OUTCOME_LABELS[outcome as AuditOutcome]() : outcome}
    </span>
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
          <TableHead>{m.audit_col_time()}</TableHead>
          <TableHead>{m.audit_col_action()}</TableHead>
          <TableHead>{m.audit_col_outcome()}</TableHead>
          <TableHead>{m.audit_col_actor()}</TableHead>
          <TableHead>{m.audit_col_target()}</TableHead>
          <TableHead>{m.audit_col_ip()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((event) => (
          <TableRow
            className="cursor-pointer"
            key={event.id}
            onClick={() => onSelect(event)}
          >
            <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
              {formatDateTime(event.occurred_at)}
            </TableCell>
            <TableCell>
              {/* A real button inside the row, so the keyboard reaches it too. */}
              <button
                className="rounded-sm text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                onClick={(click) => {
                  click.stopPropagation();
                  onSelect(event);
                }}
                type="button"
              >
                {actionLabel(event.action)}
              </button>
            </TableCell>
            <TableCell>
              <Outcome outcome={event.outcome} />
            </TableCell>
            <TableCell className="max-w-48 truncate">
              {actorLabel(event)}
            </TableCell>
            <TableCell className="w-full min-w-40 max-w-0 truncate font-mono text-muted-foreground text-xs">
              {targetLabel(event)}
            </TableCell>
            <TableCell className="font-mono text-muted-foreground text-xs">
              {event.ip_address}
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
        className="flex w-full flex-col gap-0.5 rounded-sm py-2.5 text-left text-muted-foreground text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted/40"
        onClick={() => onSelect(event)}
        type="button"
      >
        <span className="flex w-full items-baseline justify-between gap-3">
          <span className="truncate font-medium text-foreground text-sm">
            {actionLabel(event.action)}
          </span>
          <Outcome
            className={cn(
              "shrink-0",
              event.outcome === "success" && "max-md:sr-only"
            )}
            outcome={event.outcome}
          />
        </span>
        <span className="w-full truncate tabular-nums">
          {actorLabel(event)} · {formatDateTime(event.occurred_at)}
        </span>
        {target && <span className="w-full truncate font-mono">{target}</span>}
      </button>
    </li>
  );
}
