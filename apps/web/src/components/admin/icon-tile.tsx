import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

import { ALERT_TEXT } from "@/components/admin/tone";

/**
 * The rounded square that says what kind of thing a row is: a photo, a bucket, a
 * provider. It turns to the alert colour with the row's own message, so a broken row
 * is found by its shape in the column and not by a badge.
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
        "flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.75]",
        alert && ["bg-destructive/10", ALERT_TEXT],
        className
      )}
    >
      {children}
    </span>
  );
}
