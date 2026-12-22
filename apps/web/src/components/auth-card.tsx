import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@tessera/ui/components/card";
import { cn } from "@tessera/ui/lib/utils";

/** The one card on a page that asks for a single thing: signing in, a code, a new password. */
export function AuthCard({
  children,
  className,
  description,
  title,
  ...props
}: Omit<React.ComponentProps<typeof Card>, "title"> & {
  description?: React.ReactNode;
  title: React.ReactNode;
}) {
  return (
    <Card className={cn("w-full max-w-sm", className)} {...props}>
      <CardHeader>
        <h1 className="text-balance font-medium text-xl tracking-tight">
          {title}
        </h1>
        {description ? (
          // Some of these pages change their answer in place, once a link is checked or sent.
          <CardDescription aria-live="polite">{description}</CardDescription>
        ) : null}
      </CardHeader>
      {children ? <CardContent>{children}</CardContent> : null}
    </Card>
  );
}
