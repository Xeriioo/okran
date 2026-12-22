import { cn } from "@tessera/ui/lib/utils";

import { Panel, PanelBase, PanelTop } from "./panel";

/**
 * The one panel on a page that asks for a single thing: signing in, a code, a
 * new password. `stub` holds the other ways to get there.
 */
export function AuthCard({
  children,
  className,
  description,
  stub,
  title,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  description?: React.ReactNode;
  stub?: React.ReactNode;
  title: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        // Fields and buttons sized for a thumb, as on the share page
        "w-full max-w-sm **:data-[slot=button]:h-11 **:data-[slot=input]:h-11",
        className
      )}
      {...props}
    >
      <Panel>
        <PanelTop>
          <div className="flex flex-col gap-5 p-4 sm:p-5">
            <header className="flex flex-col gap-1.5">
              <h1 className="text-balance font-semibold text-xl tracking-tight">
                {title}
              </h1>
              {description ? (
                // Some of these pages change their answer in place, once a link is checked or sent.
                <p
                  aria-live="polite"
                  className="text-pretty text-muted-foreground text-sm"
                >
                  {description}
                </p>
              ) : null}
            </header>
            {children ? <div>{children}</div> : null}
          </div>
        </PanelTop>
        {stub ? <PanelBase>{stub}</PanelBase> : null}
      </Panel>
    </div>
  );
}
