import { IconArrowLeft } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@tessera/ui/components/button";
import type * as React from "react";

import * as m from "@/paraglide/messages";

/**
 * Shared header for the signed-in pages: a title and a way back to the
 * upload page on the right. These pages are reached from the account menu, and the logo
 * alone does not say it leads home.
 */
export function PageHeader({ title }: { title: string }) {
  return (
    <header className="flex items-center gap-3">
      <h1 className="min-w-0 flex-1 font-semibold text-xl tracking-tight">
        {title}
      </h1>
      <Link
        aria-label={m.share_back_home()}
        className={buttonVariants({
          className: "shrink-0",
          size: "sm",
          variant: "outline",
        })}
        to="/"
      >
        <IconArrowLeft className="size-4" />
        <span className="max-sm:hidden">{m.share_back_home()}</span>
      </Link>
    </header>
  );
}

/**
 * Frame for signed-in content pages.
 *
 * pt-20: the Header is fixed, so content has to clear its height itself.
 */
export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-20 pb-16">{children}</div>
  );
}
