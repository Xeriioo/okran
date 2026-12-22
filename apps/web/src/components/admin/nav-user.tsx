import {
  IconHome,
  IconLanguage,
  IconLogout,
  IconSelector,
  IconUserCircle,
} from "@tabler/icons-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useLogout, useSession } from "@tessera/auth/hooks";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@tessera/ui/components/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@tessera/ui/components/sidebar";
import { cn } from "@tessera/ui/lib/utils";

import { accountRoleLabel, isUnassigned } from "@/lib/admin/permissions";
import { LOCALE_LABELS, getLocale, setLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime.js";

export function NavUser() {
  const { isMobile } = useSidebar();
  const { data: account } = useSession();
  const logout = useLogout();
  const navigate = useNavigate();
  const locale = getLocale();

  if (!account) {
    return null;
  }

  const onLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => navigate({ to: "/login" }),
    });
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton className="aria-expanded:bg-muted" size="lg" />
            }
          >
            <IconUserCircle className="size-5! text-muted-foreground group-data-[collapsible=icon]:mx-auto" />
            <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate font-medium">{account.username}</span>
              <span className="truncate text-xs text-muted-foreground">
                {account.email}
              </span>
            </div>
            <IconSelector className="ml-auto size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-56"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="grid gap-0.5 font-normal text-sm leading-tight">
                <span className="truncate font-medium text-foreground">
                  {account.username}
                </span>
                <span
                  className={cn(
                    "truncate text-xs text-muted-foreground",
                    isUnassigned(account) && "italic"
                  )}
                >
                  {accountRoleLabel(account)}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {/* Back to the home page */}
            <DropdownMenuItem
              render={<Link aria-label={m.app_sidebar_back_to_site()} to="/" />}
              className="justify-start"
            >
              <IconHome />
              {m.app_sidebar_back_to_site()}
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <IconLanguage />
                {m.common_language()}
                <span className="ml-auto text-muted-foreground">
                  {LOCALE_LABELS[locale]}
                </span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  onValueChange={(value) => setLocale(value as typeof locale)}
                  value={locale}
                >
                  {locales.map((availableLocale) => (
                    <DropdownMenuRadioItem
                      key={availableLocale}
                      value={availableLocale}
                    >
                      {LOCALE_LABELS[availableLocale]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={logout.isPending} onClick={onLogout}>
              <IconLogout />
              {logout.isPending
                ? m.nav_user_logging_out()
                : m.nav_user_logout()}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
