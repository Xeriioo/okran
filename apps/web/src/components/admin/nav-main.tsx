import { Link } from "@tanstack/react-router";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@tessera/ui/components/sidebar";

import type { AdminNavGroup } from "@/components/admin/nav-items";

/**
 * The sidebar's page links. The groups are set apart by a gap; their names are
 * only read out, because ten links do not need headings to be found. The
 * settings pages have their own menu and are not listed here.
 *
 * `Link` matches active routes by prefix, so "Settings" is also highlighted on
 * `/admin/settings/mail`. On a phone the sidebar is a sheet over the page, so a
 * tap closes it; otherwise it would stay over the page just opened.
 */
export function NavMain({ groups }: { groups: AdminNavGroup[] }) {
  const { isMobile, setOpenMobile } = useSidebar();

  return groups.map((group) => (
    <SidebarGroup className="py-1.5" key={group.title}>
      <SidebarGroupLabel className="sr-only">{group.title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                className="h-8 gap-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground data-active:[&_svg]:text-sidebar-foreground max-md:h-10 [&_svg]:text-muted-foreground"
                render={
                  <Link
                    activeProps={{ "data-active": true }}
                    onClick={() => isMobile && setOpenMobile(false)}
                    to={item.url}
                  />
                }
                tooltip={item.title}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
}
