import type * as React from "react";

/**
 * A section of the account or preferences page. The title row can hold an action
 * button on the right (e.g. "New key").
 */
export function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-5 p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-medium text-base">{title}</h2>
          {description ? (
            <p className="text-muted-foreground text-sm">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Related sections on one surface, ruled apart. A section that renders nothing leaves no gap. */
export function SectionGroup({ children }: { children: React.ReactNode }) {
  return (
    <div className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
      {children}
    </div>
  );
}

/** The line a list section shows while it has no items. */
export function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground text-sm">{children}</p>;
}
