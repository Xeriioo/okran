import { useRouterState } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@tessera/ui/components/sidebar";
import type * as React from "react";

import { AppSidebar } from "@/components/admin/app-sidebar";
import type { Crumb } from "@/components/admin/site-header";
import { SiteHeader } from "@/components/admin/site-header";
import { PageTransition } from "@/components/page-transition";

/**
 * `/admin/settings/mail` → `settings`: switching tabs inside settings is not a
 * new section, so the shell does not replay.
 */
function sectionOf(pathname: string) {
  return pathname.split("/")[2] ?? "";
}

/**
 * The surface the navigation sits on. In light mode the palettes keep it within a
 * hair of the page colour, so a little ink is mixed in to tell the two apart.
 */
const FRAME =
  "bg-[color-mix(in_oklch,var(--sidebar),var(--foreground)_3%)] dark:bg-sidebar";

/** The page itself: a sheet laid on that surface, with one rounded corner. */
const SHEET =
  "min-w-0 md:mt-2 md:rounded-tl-xl md:border-t md:border-l md:border-sidebar-border";

/**
 * The admin frame: sidebar, title bar and content area. Rendered once by the
 * `/admin` layout, so on navigation the sidebar and title bar stay put and only
 * the content replays its entrance animation.
 */
export function AdminShell({
  crumbs,
  children,
}: {
  crumbs: Crumb[];
  children: React.ReactNode;
}) {
  const section = useRouterState({
    select: (state) => sectionOf(state.location.pathname),
  });

  return (
    <SidebarProvider
      className={FRAME}
      style={
        {
          "--header-height": "calc(var(--spacing) * 12)",
          "--sidebar-width": "calc(var(--spacing) * 58)",
        } as React.CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset className={SHEET}>
        <SiteHeader crumbs={crumbs} />
        <div className="flex flex-1 flex-col">
          <PageTransition
            className="@container/main flex w-full max-w-[90rem] flex-1 flex-col gap-6 px-4 py-5 lg:px-6"
            transitionKey={section}
          >
            {children}
          </PageTransition>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
