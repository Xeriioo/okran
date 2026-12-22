import { buttonVariants } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { CHIP } from "@/components/admin/controls";

/**
 * The lower layer of the site's panels (`PanelBase`), standing on its own. Everything
 * on a page sits on one of these; nothing inside it gets a frame of its own.
 */
export function Surface({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col rounded-[1.125rem] border bg-panel px-4 pt-3 pb-3 sm:px-5",
        className
      )}
      {...props}
    />
  );
}

/** The line that opens a panel: what is on it, and its actions at the other end. */
export function SurfaceBar({
  children,
  action,
}: {
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      {children}
      {action}
    </div>
  );
}

/** One part of a page: a panel with a heading and its actions on the same line. */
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
    <Surface className={cn("gap-1", className)}>
      <SurfaceBar action={action}>
        <h2 className="text-[0.9375rem]">{title}</h2>
      </SurfaceBar>
      {children}
    </Surface>
  );
}

/** A section's way to the page behind it. */
export const SECTION_LINK = cn(
  buttonVariants({ variant: "outline" }),
  CHIP,
  "-mr-1.5"
);

/**
 * The line above a page's only list: what is in it on the left, its filters and
 * primary action on the right. The page's own name is already in the title bar.
 */
export function ListBar({
  summary,
  children,
}: {
  summary?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <SurfaceBar
      action={
        children && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {children}
          </div>
        )
      }
    >
      <div className="min-w-0 text-pretty text-muted-foreground text-sm tabular-nums">
        {summary}
      </div>
    </SurfaceBar>
  );
}
