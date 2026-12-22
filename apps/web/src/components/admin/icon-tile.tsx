import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * The site's `FileTile` for what is not a file: a bucket, a provider, an account. It
 * turns red with the row's own message, so a broken row is found by its shape in the
 * column and not by a badge.
 *
 * Decorative: the row's text always says the same.
 */
export function IconTile({
  alert = false,
  children,
  className,
}: {
  alert?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-[0.8125rem] [&_svg]:size-5 [&_svg]:stroke-[1.6]",
        alert
          ? "bg-destructive/12 text-destructive"
          : "bg-tile text-muted-foreground",
        className
      )}
    >
      {children}
    </span>
  );
}
