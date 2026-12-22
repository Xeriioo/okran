import { IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";
import { cn } from "@tessera/ui/lib/utils";
import type { ReactNode } from "react";

export type NoticeTone = "info" | "warning" | "danger";

/**
 * Something the admin has to know or act on: an icon and a sentence, straight on the
 * page. It has no box and no tint, so a page with a permanent warning stays calm;
 * the icon is coloured only when something is broken now.
 */
export function Notice({
  tone = "info",
  title,
  icon,
  children,
  className,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flex max-w-[80ch] gap-2 text-sm", className)}
      data-slot="notice"
      role={tone === "info" ? undefined : "alert"}
    >
      <span
        className={cn(
          "mt-0.5 shrink-0 [&_svg]:size-4",
          tone === "info" && "text-muted-foreground",
          tone === "danger" && "text-destructive"
        )}
      >
        {icon ?? (tone === "info" ? <IconInfoCircle /> : <IconAlertTriangle />)}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        {title && <p>{title}</p>}
        {children && (
          <div
            className={cn(
              "text-pretty",
              (title || tone === "info") && "text-muted-foreground"
            )}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
