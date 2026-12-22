import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * One part of a page: a plain heading, its actions on the same line, and the
 * content straight on the page surface. The page's own name is already in the
 * title bar, so a page with a single list has no section heading at all.
 */
export function Section({
  title,
  action,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="font-semibold text-sm">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A section's way to the page behind it: a quiet text link, flush with the edge. */
export const SECTION_LINK =
  "rounded-sm text-muted-foreground text-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-md:py-2";

/**
 * The line above a page's only list: what is in it on the left, its filters and
 * primary action on the right.
 */
export function ListBar({
  summary,
  children,
}: {
  summary?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 text-muted-foreground text-sm tabular-nums">
        {summary}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {children}
        </div>
      )}
    </div>
  );
}
