import { Table } from "@tessera/ui/components/table";
import { cn } from "@tessera/ui/lib/utils";
import type { ComponentProps } from "react";

/**
 * The console's table: a tinted header band, thin rules between the rows and no
 * frame around it, so it can sit straight on the page.
 */
export function AdminTable({
  className,
  ...props
}: ComponentProps<typeof Table>) {
  return (
    <Table
      className={cn(
        "[&_thead_tr]:border-0 [&_thead_tr]:hover:bg-transparent",
        "[&_th]:h-8 [&_th]:bg-muted/60 [&_th]:px-3 [&_th]:font-medium [&_th]:text-muted-foreground [&_th]:text-xs",
        "[&_th:first-child]:rounded-l-md [&_th:last-child]:rounded-r-md",
        "[&_td]:h-10 [&_td]:px-3 [&_td]:py-1.5",
        className
      )}
      {...props}
    />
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
        "flex items-center justify-end gap-0.5 text-muted-foreground",
        "[@media(hover:hover)]:opacity-0 in-[tr:hover]:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100",
        className
      )}
      {...props}
    />
  );
}

/** The same rows on a phone: a ruled list instead of a stack of boxes. */
export function RuledList({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn("flex flex-col divide-y border-y", className)}
      {...props}
    />
  );
}
