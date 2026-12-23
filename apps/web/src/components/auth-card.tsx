import { DotGlyph } from "@okran/ui/components/dots/dot-glyph";
import { DotSurface } from "@okran/ui/components/dots/dot-surface";
import { cn } from "@okran/ui/lib/utils";
import type { Icon } from "@tabler/icons-react";

import { Panel, PanelBase, PanelHeading, PanelTop } from "./panel";

/**
 * A page that asks for a single thing: signing in, a code, a new password. The
 * raised layer says what is asked for, in dots and words, as it does for a share;
 * the layer under it takes the answer.
 *
 * Rendered in the same place from one step to the next, so the dots regroup
 * into the next `icon` instead of starting over.
 */
export function AuthCard({
  children,
  className,
  description,
  footer,
  icon,
  title,
  tone,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  description?: React.ReactNode;
  /** The way to another page, under the panel. */
  footer?: React.ReactNode;
  icon: Icon;
  title: string;
  tone?: "success";
}) {
  return (
    // As on the home page: a card taller than the screen starts under the header
    <div className="relative z-0 flex min-h-svh w-full min-w-0 px-6 py-20">
      <div
        className={cn(
          "m-auto w-full max-w-[29rem]",
          // 16px text: iOS zooms the page into any input smaller than that
          "**:data-[slot=input]:h-12 **:data-[slot=input]:rounded-lg **:data-[slot=input]:px-3.5 **:data-[slot=input]:text-base",
          className
        )}
        {...props}
      >
        <Panel>
          <PanelTop>
            <DotSurface />
            <div className="flex justify-center pt-8" data-tile-hero>
              <DotGlyph icon={icon} tone={tone} />
            </div>
            <PanelHeading title={title}>
              {description ? (
                // Some of these pages change their answer in place, once a link is checked or sent.
                <p aria-live="polite" className="max-w-80 text-balance">
                  {description}
                </p>
              ) : null}
            </PanelHeading>
          </PanelTop>
          {children ? <PanelBase>{children}</PanelBase> : null}
        </Panel>
        {footer ? (
          <p
            className="mt-4 text-center text-muted-foreground text-sm [&>a]:text-foreground [&>a]:underline [&>a]:underline-offset-4"
            data-calm-sea
          >
            {footer}
          </p>
        ) : null}
      </div>
    </div>
  );
}
