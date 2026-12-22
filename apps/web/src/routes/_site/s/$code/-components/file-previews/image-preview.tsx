import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import type { FilePreviewProps } from "@/routes/_site/s/$code/-components/file-previews/types";
import { FileHero } from "@/routes/_site/s/$code/-components/file-sheet";

/**
 * The picture edge to edge. The frame takes its shape once it is known, and never
 * pushes the button off the screen. An upright picture cannot fill the width
 * under that limit, so it lies on the tray as a print instead.
 */
export function ImagePreview({ filename, url }: FilePreviewProps) {
  const [aspect, setAspect] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <FileHero filename={filename} />;
  }
  const upright = aspect !== null && aspect < 1;
  return (
    <div
      className="relative max-h-[56svh] min-h-40 w-full overflow-hidden border-b bg-muted/60 transition-[aspect-ratio] duration-300 ease-out motion-reduce:transition-none dark:bg-background/40"
      style={{ aspectRatio: aspect ?? 4 / 3 }}
    >
      <div
        className={cn(
          "absolute flex items-center justify-center",
          upright ? "inset-5" : "inset-0"
        )}
      >
        <img
          alt={filename}
          className={cn(
            "transition-opacity duration-300",
            upright
              ? "max-h-full max-w-full rounded-md"
              : "size-full object-scale-down",
            aspect === null && "opacity-0"
          )}
          onError={() => setFailed(true)}
          onLoad={({ currentTarget: image }) =>
            setAspect(image.naturalWidth / image.naturalHeight || 4 / 3)
          }
          src={url}
        />
      </div>
    </div>
  );
}
