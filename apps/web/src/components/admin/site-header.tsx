import { IconChevronLeft, IconSearch } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { AnimatedThemeToggler } from "@tessera/ui/components/animated-theme-toggler";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@tessera/ui/components/breadcrumb";
import { Button, buttonVariants } from "@tessera/ui/components/button";
import { SidebarTrigger } from "@tessera/ui/components/sidebar";
import { cn } from "@tessera/ui/lib/utils";
import { Fragment, useState } from "react";

import { CommandMenu } from "@/components/admin/command-menu";
import { CHIP, ROW_BUTTON } from "@/components/admin/controls";
import { useThemeMode } from "@/hooks/admin/use-theme-mode";
import * as m from "@/paraglide/messages";

const APPLE_PLATFORM = /Mac|iPhone|iPad/u;

export interface Crumb {
  title: string;
  /** Where the crumb links to; the last crumb is the current page and is not a link. */
  to: string;
}

/**
 * Sticky title bar: the sidebar toggle, where you are, then search and the
 * light/dark switch.
 *
 * Desktop shows the whole trail ("Settings › Mail"). A phone has no room for
 * it, so there it is a back link to the parent and the current page's title.
 */
export function SiteHeader({ crumbs }: { crumbs: Crumb[] }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const current = crumbs.at(-1);
  const parent = crumbs.at(-2);

  return (
    <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center bg-background">
      <div className="flex w-full min-w-0 items-center gap-1 px-4 md:gap-2 md:pr-6 md:pl-3">
        <SidebarTrigger
          className={cn(ROW_BUTTON, "max-md:-ml-2.5 md:-ml-1.5")}
        />

        <div className="flex min-w-0 flex-1 items-center gap-1 md:hidden">
          {parent && (
            <Link
              aria-label={parent.title}
              className={cn(
                buttonVariants({ size: "icon", variant: "ghost" }),
                ROW_BUTTON,
                "-ml-2"
              )}
              to={parent.to}
            >
              <IconChevronLeft />
            </Link>
          )}
          <h1 className="truncate font-semibold text-lg tracking-tight">
            {current?.title}
          </h1>
        </div>

        <Breadcrumb className="hidden min-w-0 flex-1 md:block">
          <BreadcrumbList>
            {crumbs.map((crumb, index) => (
              <Fragment key={crumb.to}>
                {index > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {index === crumbs.length - 1 ? (
                    <BreadcrumbPage className="font-semibold text-lg tracking-tight">
                      <h1>{crumb.title}</h1>
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink
                      className="text-lg tracking-tight"
                      render={<Link to={crumb.to} />}
                    >
                      {crumb.title}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex shrink-0 items-center max-md:-mr-2.5 md:gap-1.5">
          <SearchButton onClick={() => setSearchOpen(true)} />
          <ThemeToggle />
        </div>
      </div>
      <CommandMenu onOpenChange={setSearchOpen} open={searchOpen} />
    </header>
  );
}

/** A search box on desktop with the shortcut shown; an icon button on a phone. */
function SearchButton({ onClick }: { onClick: () => void }) {
  return (
    <>
      <Button
        aria-label={m.admin_command_title()}
        className={cn(ROW_BUTTON, "md:hidden")}
        onClick={onClick}
        size="icon"
        type="button"
        variant="ghost"
      >
        <IconSearch />
      </Button>
      <Button
        className={cn(
          CHIP,
          "hidden w-48 justify-start gap-2 md:inline-flex lg:w-56"
        )}
        onClick={onClick}
        type="button"
        variant="outline"
      >
        <IconSearch />
        <span className="flex-1 text-left">{m.admin_command_title()}</span>
        <kbd className="pointer-events-none font-mono text-xs text-muted-foreground">
          {isMac() ? "⌘K" : "Ctrl K"}
        </kbd>
      </Button>
    </>
  );
}

function ThemeToggle() {
  const { resolved, setMode } = useThemeMode();
  return (
    <AnimatedThemeToggler
      aria-label={m.admin_toggle_theme()}
      className={cn(
        buttonVariants({ size: "icon", variant: "ghost" }),
        ROW_BUTTON
      )}
      onThemeChange={setMode}
      theme={resolved}
    />
  );
}

function isMac(): boolean {
  return APPLE_PLATFORM.test(navigator.platform);
}
