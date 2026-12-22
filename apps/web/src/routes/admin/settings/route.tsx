import {
  Outlet,
  createFileRoute,
  useRouterState,
} from "@tanstack/react-router";

import { PageTransition } from "@/components/page-transition";
import { PERMISSIONS } from "@/lib/admin/permissions";
import { requirePermission } from "@/lib/admin/route-guard";
import * as m from "@/paraglide/messages";

import { SettingsNav } from "./-components/settings-nav";

/**
 * Layout shared by every settings tab. The menu is in the sidebar, one level up in
 * `admin/route.tsx`; `SettingsNav` stands in for it when the sidebar is not open.
 *
 * Permissions are checked here once, since every settings tab needs only
 * `settings:read`, and they share the "Settings" title.
 */
export const Route = createFileRoute("/admin/settings")({
  beforeLoad: ({ context, location }) =>
    requirePermission(
      context.queryClient,
      location.href,
      PERMISSIONS.settingsRead
    ),
  component: SettingsLayout,
  staticData: { title: m.settings_page_shell_title },
});

/**
 * One width for every tab, so controls stay near their labels and in the same place
 * from tab to tab. Aligned with the title above it, like every other page.
 */
function SettingsLayout() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  return (
    <div className="flex w-full max-w-[52rem] flex-col gap-6">
      <SettingsNav />
      <PageTransition className="min-w-0" transitionKey={pathname}>
        <Outlet />
      </PageTransition>
    </div>
  );
}
