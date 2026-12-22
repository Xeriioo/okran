import { useEffect, useState } from "react";

import { SvgImage } from "@/components/svg-image";
import { PreviewPlaceholder } from "@/routes/_site/s/$code/-components/file-previews/preview-placeholder";
import type { FilePreviewProps } from "@/routes/_site/s/$code/-components/file-previews/types";
import { FileHero } from "@/routes/_site/s/$code/-components/file-sheet";

/**
 * The download endpoint sends octet-stream + nosniff, so a browser will not draw it
 * as SVG and a plain <img src> shows a broken image. Fetch it first and let SvgImage
 * wrap it in an image/svg+xml blob.
 */
export function SvgPreview({ filename, url }: FilePreviewProps) {
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "error" }
    | { status: "ready"; blob: Blob }
  >({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(response.statusText);
        }
        setState({ blob: await response.blob(), status: "ready" });
      } catch {
        if (!controller.signal.aborted) {
          setState({ status: "error" });
        }
      }
    })();
    return () => controller.abort();
  }, [url]);

  if (state.status === "loading") {
    return <PreviewPlaceholder />;
  }

  if (state.status === "error") {
    return <FileHero filename={filename} />;
  }

  return (
    <SvgImage
      alt={filename}
      className="h-64 rounded-none border-0 border-b bg-muted/60 p-6 sm:h-[min(24rem,56svh)] dark:bg-background/40"
      source={state.blob}
    />
  );
}
