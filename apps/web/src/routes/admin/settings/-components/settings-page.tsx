import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

import { FIELDS } from "@/components/admin/controls";
import { Surface, SurfaceBar } from "@/components/admin/section";

/**
 * Content of a settings tab: one or more `SettingsCard`s. The tab's name is already
 * in the title bar, so there is no heading here; the width lives in
 * `settings/route.tsx`.
 */
export function SettingsPage({ children }: { children: ReactNode }) {
  return <div className={SETTINGS_FORM}>{children}</div>;
}

/**
 * The gap between sections, for a form that spans several of them. A notice about the
 * whole page sits between the panels, in line with their text.
 */
export const SETTINGS_FORM =
  "flex flex-col gap-4 *:data-[slot=notice]:px-4 *:data-[slot=notice]:py-1.5 sm:*:data-[slot=notice]:px-5";

/**
 * Setting rows, held apart by their own height like every other row of the console. A
 * notice belongs to the row above it, so it does not get the full gap.
 */
const ROWS = cn(
  "*:data-[slot=field-group]:gap-0 [&>[data-slot=field-group]>*]:py-3",
  "[&>[data-slot=field-group]>[data-slot=notice]]:pt-0"
);

/**
 * One section of a page: a panel with its heading and its rows. The description is for
 * a consequence the rows do not state themselves. Leave the title out when the page has
 * a single section or the first row already says it.
 *
 * Also used for a page with several independently submitted forms: the three
 * providers on the sign-in page save separately, since in one batch an error in
 * one would send back the changes to the other two.
 */
export function SettingsCard({
  title,
  description,
  action,
  children,
}: {
  title?: string;
  description?: ReactNode;
  /** Buttons on the right of the title row, such as "Add". */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Surface className={cn(FIELDS, ROWS)}>
      {(title || action) && (
        <SurfaceBar action={action}>
          {title && <h2 className="font-medium text-[0.9375rem]">{title}</h2>}
        </SurfaceBar>
      )}
      {description && (
        <p className="mb-1.5 max-w-[70ch] text-pretty text-muted-foreground text-sm">
          {description}
        </p>
      )}
      {children}
    </Surface>
  );
}
