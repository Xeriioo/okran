import { Flame } from "lucide-react";

/** Said right above the button that spends the share, where it cannot be missed. */
export function OneTimeNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-balance text-sm leading-snug">
      <Flame
        aria-hidden="true"
        className="mt-px size-4 shrink-0 text-primary dark:text-foreground"
      />
      {children}
    </p>
  );
}
