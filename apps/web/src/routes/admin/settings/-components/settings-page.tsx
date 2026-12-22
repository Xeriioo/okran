import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

/**
 * Content of a settings tab: one or more `SettingsCard`s. The tab's name is already
 * in the title bar, so there is no heading here; the width lives in
 * `settings/route.tsx`.
 */
export function SettingsPage({ children }: { children: ReactNode }) {
  return <div className={SETTINGS_FORM}>{children}</div>;
}

/** The gap between sections, for a form that spans several of them. */
export const SETTINGS_FORM = "flex flex-col gap-9";

/**
 * Setting rows on hairlines. A notice belongs to the row above it, so it gets neither
 * a line of its own nor the full gap.
 */
const ROWS = cn(
  "*:data-[slot=field-group]:gap-0 *:data-[slot=field-group]:border-b",
  "[&>[data-slot=field-group]>*]:border-t [&>[data-slot=field-group]>*]:py-3.5",
  "[&>[data-slot=field-group]>[data-slot=notice]]:border-t-0 [&>[data-slot=field-group]>[data-slot=notice]]:pt-0"
);

/**
 * One section of a page: a plain heading over rows that sit straight on the page. The
 * description is for a consequence the rows do not state themselves. Leave the title
 * out when the page has a single section or the first row already says it.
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
  const hasHeader = Boolean(title || description || action);

  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-3",
        ROWS,
        // Without a heading the title bar is right above, and draws the line itself.
        !hasHeader &&
          "[&>[data-slot=field-group]>*:first-child]:border-t-0 [&>[data-slot=field-group]>*:first-child]:pt-0"
      )}
    >
      {hasHeader && (
        <header className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1">
            {title && <h2 className="font-semibold text-sm">{title}</h2>}
            {description && (
              <p className="max-w-[70ch] text-pretty text-muted-foreground text-sm">
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
