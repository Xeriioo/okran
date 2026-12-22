import { LoaderCircle } from "lucide-react";

/** Holds a preview's place while its file is fetched. Quick ones finish before the spinner shows. */
export function PreviewPlaceholder() {
  return (
    <div className="flex h-64 items-center justify-center border-b bg-muted/60 text-muted-foreground dark:bg-background/40">
      <div className="fade-in animate-in fill-mode-both delay-300 duration-300">
        <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
      </div>
    </div>
  );
}
