import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@tessera/ui/components/button";
import { cn } from "@tessera/ui/lib/utils";

import { SHARES_PAGE_SIZE } from "@/hooks/use-shares";
import * as m from "@/paraglide/messages";

/**
 * Previous/next are `Link`s, not buttons, so middle-click and copying the link work.
 * At either end they render as a disabled span: a link has no disabled state, only
 * the absence of an href.
 */
export function SharesPagination({
  page,
  offset,
  total,
}: {
  page: number;
  offset: number;
  total: number;
}) {
  const lastPage = Math.max(1, Math.ceil(total / SHARES_PAGE_SIZE));

  if (lastPage === 1) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-muted-foreground text-sm tabular-nums">
        {m.shares_range({
          from: offset + 1,
          to: Math.min(offset + SHARES_PAGE_SIZE, total),
          total,
        })}
      </p>
      <div className="flex items-center gap-2">
        <PageLink disabled={page <= 1} label={m.shares_prev()} to={page - 1}>
          <IconChevronLeft size={16} />
          {m.shares_prev()}
        </PageLink>
        <PageLink
          disabled={page >= lastPage}
          label={m.shares_next()}
          to={page + 1}
        >
          {m.shares_next()}
          <IconChevronRight size={16} />
        </PageLink>
      </div>
    </div>
  );
}

function PageLink({
  to,
  disabled,
  label,
  children,
}: {
  to: number;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className = cn(
    buttonVariants({ size: "sm", variant: "outline" }),
    disabled && "pointer-events-none opacity-50"
  );

  if (disabled) {
    return (
      <span aria-disabled className={className}>
        {children}
      </span>
    );
  }

  return (
    <Link
      aria-label={label}
      className={className}
      search={(current) => ({ ...current, page: to })}
      to="."
    >
      {children}
    </Link>
  );
}
