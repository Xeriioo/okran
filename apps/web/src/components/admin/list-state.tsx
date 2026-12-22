import { IconRefresh } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { Skeleton } from "@tessera/ui/components/skeleton";
import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

import { ALERT_TEXT } from "@/components/admin/tone";
import * as m from "@/paraglide/messages";

/**
 * Placeholder rows while an admin list loads, on the same rules and heights as the
 * rows that replace them so the page does not jump: two-line rows on a phone, a
 * header band and table rows from `md` up.
 */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const keys = Array.from({ length: rows }, (_, index) => `row-${index}`);

  return (
    <output aria-busy="true" aria-label={m.common_loading()} className="block">
      <ul className="flex flex-col divide-y border-y md:hidden">
        {keys.map((key) => (
          <li className="flex flex-col gap-2 py-3" key={key}>
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </li>
        ))}
      </ul>
      <div className="hidden flex-col md:flex">
        <div className="h-8 rounded-md bg-muted/60" />
        {keys.map((key) => (
          <div className="flex h-10 items-center gap-6 border-b px-3" key={key}>
            <Skeleton className="h-3.5 w-1/5" />
            <Skeleton className="h-3.5 w-1/4" />
            <Skeleton className="ml-auto h-3.5 w-16" />
          </div>
        ))}
      </div>
    </output>
  );
}

/** One sentence where a part of a page failed to load. */
export function LoadError({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("text-sm", ALERT_TEXT, className)} role="alert">
      {children}
    </p>
  );
}

/** A failed list says so and offers another try instead of leaving a dead page. */
export function ListError({
  message,
  onRetry,
  isRetrying,
}: {
  message: string;
  onRetry: () => void;
  isRetrying: boolean;
}) {
  return (
    <div className="flex flex-col items-start gap-3 border-t py-4">
      <LoadError>{message}</LoadError>
      <Button
        disabled={isRetrying}
        onClick={onRetry}
        size="sm"
        type="button"
        variant="outline"
      >
        <IconRefresh className={isRetrying ? "animate-spin" : undefined} />
        {m.admin_retry()}
      </Button>
    </div>
  );
}

export function ListEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="border-t py-4 text-muted-foreground text-sm">{children}</p>
  );
}
