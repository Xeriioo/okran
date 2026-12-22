import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@tessera/ui/components/select";
import { useSidebar } from "@tessera/ui/components/sidebar";

import { settingsNavGroups } from "@/lib/admin/settings-nav";
import * as m from "@/paraglide/messages";

/**
 * Switches settings tabs from inside the page. The open sidebar lists them under
 * "Settings" (`NavMain`), so this shows only while it does not: on a phone, or with
 * the sidebar collapsed to icons.
 */
export function SettingsNav() {
  const navigate = useNavigate();
  const { isMobile, state } = useSidebar();
  const pathname = useRouterState({
    select: (router) => router.location.pathname,
  });

  if (!isMobile && state === "expanded") {
    return null;
  }

  const groups = settingsNavGroups();
  const items = groups.flatMap((group) => group.items);
  const current = items.find((item) => pathname.startsWith(item.url));

  const handleChange = (url: string | null) => {
    if (url) {
      navigate({ to: url });
    }
  };

  return (
    <Select onValueChange={handleChange} value={current?.url ?? null}>
      <SelectTrigger
        aria-label={m.settings_page_shell_title()}
        className="h-8.5! w-full rounded-[0.8125rem] px-3 max-md:h-10! md:w-60"
      >
        <SelectValue>
          {(url: string) => items.find((item) => item.url === url)?.title}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {groups.map((group) => (
          <SelectGroup key={group.title}>
            <SelectLabel>{group.title}</SelectLabel>
            {group.items.map((item) => (
              <SelectItem key={item.url} value={item.url}>
                {item.title}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
