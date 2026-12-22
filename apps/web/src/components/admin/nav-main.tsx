import { Link, useRouterState } from "@tanstack/react-router";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@tessera/ui/components/sidebar";
import { cn } from "@tessera/ui/lib/utils";

import type { AdminNavGroup } from "@/components/admin/nav-items";
import { SETTINGS_URL } from "@/components/admin/nav-items";
import { settingsNavGroups } from "@/lib/admin/settings-nav";
import * as m from "@/paraglide/messages";

/**
 * The sidebar's page links. The groups are set apart by a gap; their names are
 * only read out, because ten links do not need headings to be found. The settings
 * tabs open under "Settings" while one of them is shown.
 *
 * `Link` matches active routes by prefix, so "Settings" is also highlighted on
 * `/admin/settings/mail`, unless the tab itself is listed below it. On a phone the
 * sidebar is a sheet over the page, so a tap closes it; otherwise it would stay over
 * the page just opened.
 */
export function NavMain({ groups }: { groups: AdminNavGroup[] }) {
  const { isMobile, setOpenMobile, state } = useSidebar();
  const inSettings = useRouterState({
    select: (router) => router.location.pathname.startsWith(SETTINGS_URL),
  });
  const showsTabs = inSettings && (isMobile || state === "expanded");
  const handleNavigate = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return groups.map((group) => (
    <SidebarGroup className="py-1.5" key={group.title}>
      <SidebarGroupLabel className="sr-only">{group.title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => {
            const hasTabs = item.url === SETTINGS_URL && showsTabs;
            return (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton
                  className={cn(
                    "h-8 gap-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground data-active:[&_svg]:text-sidebar-foreground max-md:h-10 [&_svg]:text-muted-foreground",
                    hasTabs && "data-active:not-hover:bg-transparent"
                  )}
                  render={
                    <Link
                      activeProps={{ "data-active": true }}
                      onClick={handleNavigate}
                      to={item.url}
                    />
                  }
                  tooltip={item.title}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </SidebarMenuButton>
                {hasTabs && <SettingsTabs onNavigate={handleNavigate} />}
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
}

/**
 * The settings tabs, in the same groups as the ⌘K menu, set apart by a gap. The line
 * on the left hangs from the Settings icon, so the list reads as its children.
 */
function SettingsTabs({ onNavigate }: { onNavigate: () => void }) {
  return (
    <nav
      aria-label={m.settings_page_shell_title()}
      className="mt-0.5 ml-[0.9375rem] flex flex-col gap-1.5 border-sidebar-border border-l py-0.5"
    >
      {settingsNavGroups().map((group) => (
        <SidebarMenuSub
          aria-label={group.title}
          className="mx-0 gap-px border-l-0 py-0 pr-0 pl-2.5"
          key={group.title}
        >
          {group.items.map((item) => (
            <SidebarMenuSubItem key={item.url}>
              <SidebarMenuSubButton
                className="h-6.5 text-sidebar-foreground/75 data-active:font-medium data-active:text-sidebar-foreground data-[size=md]:text-[0.8125rem] max-md:h-9"
                render={
                  <Link
                    activeProps={{
                      "aria-current": "page",
                      "data-active": true,
                    }}
                    onClick={onNavigate}
                    to={item.url}
                  />
                }
              >
                <span>{item.title}</span>
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      ))}
    </nav>
  );
}
