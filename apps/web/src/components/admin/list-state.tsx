import { IconRefresh } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

import { CHIP } from "@/components/admin/controls";
import * as m from "@/paraglide/messages";

/**
 * Placeholder rows while an admin list loads, as tall as the rows that replace them so
 * the page does not jump: a tile, a name and the line under it.
 */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  const keys = Array.from({ length: rows }, (_, index) => `row-${index}`);

  return (
    <output aria-busy="true" aria-label={m.common_loading()} className="block">
      <ul className="flex animate-pulse flex-col motion-reduce:animate-none">
        {keys.map((key) => (
          <li className="flex h-15 items-center gap-3.5" key={key}>
            <span className="size-10 rounded-[0.8125rem] bg-tile" />
            <span className="flex flex-1 flex-col gap-2">
              <span className="h-3.5 w-2/5 max-w-48 rounded bg-tile" />
              <span className="h-3 w-3/5 max-w-72 rounded bg-tile" />
            </span>
          </li>
        ))}
      </ul>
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
    <p className={cn("text-destructive text-sm", className)} role="alert">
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
    <div className="flex flex-wrap items-center justify-between gap-3 py-2">
      <LoadError>{message}</LoadError>
      <Button
        className={CHIP}
        disabled={isRetrying}
        onClick={onRetry}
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
  return <p className="py-3 text-muted-foreground text-sm">{children}</p>;
}
