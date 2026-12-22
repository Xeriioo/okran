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
 * The admin frame: sidebar, title bar and content area, all on the page's own colour,
 * so the panels are the only surfaces. Rendered once by the `/admin` layout: on
 * navigation the sidebar and title bar stay put and only the content replays its
 * entrance animation.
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
      className="bg-background"
      style={
        {
          "--header-height": "calc(var(--spacing) * 16)",
          "--sidebar-width": "calc(var(--spacing) * 60)",
        } as React.CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <SiteHeader crumbs={crumbs} />
        <div className="flex flex-1 flex-col">
          <PageTransition
            className="@container/main flex w-full max-w-[90rem] flex-1 flex-col gap-4 px-4 pt-1 pb-6 md:pr-6 md:pl-3"
            transitionKey={section}
          >
            {children}
          </PageTransition>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
