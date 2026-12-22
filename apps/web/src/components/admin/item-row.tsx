import { cn } from "@tessera/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

/** Rows on a panel, held apart by their own height instead of rules. */
export function RowList({ className, ...props }: ComponentProps<"ul">) {
  return <ul className={cn("flex flex-col", className)} {...props} />;
}

/**
 * One thing in a list, laid out like a file on its way up: a tile, its name with one
 * quiet line under it, what is worth comparing on the right, then the buttons.
 */
export function ItemRow({
  tile,
  title,
  detail,
  trailing,
  actions,
  children,
  className,
}: {
  tile: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
  /** A phone has no room for it beside the name, so there it is one more line. */
  trailing?: ReactNode;
  actions?: ReactNode;
  /** Under the detail line, for a row that says more. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex min-h-15 gap-3.5 py-2.5",
        children ? "items-start" : "items-center",
        className
      )}
    >
      {tile}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className={ROW_TITLE}>{title}</div>
        {detail && <div className={ROW_DETAIL}>{detail}</div>}
        {trailing && (
          <div className={cn(ROW_DETAIL, "sm:hidden")}>{trailing}</div>
        )}
        {children}
      </div>
      {trailing && (
        <div className="shrink-0 text-right text-muted-foreground text-sm leading-5.5 tabular-nums max-sm:hidden">
          {trailing}
        </div>
      )}
      {actions && (
        <div className="-mr-2 flex h-10 shrink-0 items-center">{actions}</div>
      )}
    </li>
  );
}

export const ROW_TITLE = "min-w-0 truncate text-[0.9375rem] leading-5.5";
export const ROW_DETAIL =
  "min-w-0 truncate text-muted-foreground text-sm leading-5 tabular-nums";
