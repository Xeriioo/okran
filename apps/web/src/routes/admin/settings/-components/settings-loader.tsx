import type { components } from "@tessera/api/schema";
import { Skeleton } from "@tessera/ui/components/skeleton";
import type { ReactNode } from "react";

import { LoadError } from "@/components/admin/list-state";
import { Surface } from "@/components/admin/section";
import { useSettings } from "@/hooks/admin/use-settings";
import * as m from "@/paraglide/messages";

type Settings = components["schemas"]["SettingsResponse"];

/**
 * Load the settings first, then mount the form.
 *
 * The form reads its initial values once, on mount, so the data must exist by
 * then. If the form handled `undefined` itself, the first render's defaults
 * would be empty and pressing Save would wipe the real settings.
 */
export function SettingsLoader({
  children,
}: {
  children: (settings: Settings) => ReactNode;
}) {
  const settings = useSettings();

  if (settings.isPending) {
    return <RowsSkeleton />;
  }

  if (settings.isError || !settings.data) {
    return <LoadError>{m.settings_loader_error()}</LoadError>;
  }

  return children(settings.data);
}

/** Empty setting rows, on the same panel as the ones that replace them. */
function RowsSkeleton() {
  return (
    <Surface>
      <output
        aria-busy="true"
        aria-label={m.settings_loader_loading()}
        className="flex flex-col"
      >
        {["first", "second", "third"].map((row) => (
          <div
            className="flex h-18 items-center justify-between gap-8"
            key={row}
          >
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-1/4 bg-tile" />
              <Skeleton className="h-3 w-3/5 bg-tile" />
            </div>
            <Skeleton className="h-8.5 w-24 rounded-[0.8125rem] bg-tile" />
          </div>
        ))}
      </output>
    </Surface>
  );
}
