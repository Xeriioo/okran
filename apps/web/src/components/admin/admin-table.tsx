import { Table } from "@tessera/ui/components/table";
import { cn } from "@tessera/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { ROW_DETAIL, ROW_TITLE } from "@/components/admin/item-row";

/**
 * The console's table, laid straight on a panel: quiet column names, and rows held
 * apart by their height. The row under the pointer lights up a little past the panel's
 * text edge, so its content stays aligned with the heading above.
 */
export function AdminTable({
  className,
  ...props
}: ComponentProps<typeof Table>) {
  return (
    <div className="-mx-2.5">
      <Table
        className={cn(
          // A selected row rises to the upper layer, where its tile still shows
          "[&_tr]:border-0 [&_thead_tr]:hover:bg-transparent [&_tr[data-state=selected]]:bg-raised",
          "[&_th]:h-9 [&_th]:px-3 [&_th]:font-medium [&_th]:text-[0.8125rem] [&_th]:text-muted-foreground",
          "[&_td]:h-15 [&_td]:px-3 [&_td]:py-2",
          "[&_tr>*:first-child]:pl-2.5 [&_tr>*:last-child]:pr-2.5",
          "[&_td:first-child]:rounded-l-[0.8125rem] [&_td:last-child]:rounded-r-[0.8125rem]",
          className
        )}
        {...props}
      />
    </div>
  );
}

/** A table row's name: its tile, then the same two lines as an `ItemRow`. */
export function NameCell({
  tile,
  title,
  detail,
}: {
  tile: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-3.5">
      {tile}
      <span className="flex min-w-0 flex-col">
        <span className={ROW_TITLE}>{title}</span>
        {detail && <span className={ROW_DETAIL}>{detail}</span>}
      </span>
    </span>
  );
}

/**
 * A row's icon buttons. With a mouse they show on the row being pointed at, so a long
 * list is not a column of icons; they stay visible on touch screens, and with the
 * keyboard as soon as one is focused or its menu is open.
 */
export function RowActions({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "flex items-center justify-end text-muted-foreground",
        "[@media(hover:hover)]:opacity-0 in-[tr:hover]:opacity-100 in-[li:hover]:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100",
        className
      )}
      {...props}
    />
  );
}
