import { FileHero } from "@/routes/_site/-components/file-tile";
import type { FilePreviewProps } from "@/routes/_site/s/$code/-components/file-previews/types";

import { PdfPages, usePdf } from "../pdf-pages";
import { PreviewPlaceholder } from "./preview-placeholder";

/** The document's pages in a tray that never pushes the button off the screen. */
export function PdfPreview({ filename, url }: FilePreviewProps) {
  const state = usePdf(url);

  // Protected by its own password, or not a PDF after all
  if (state.status === "failed") {
    return <FileHero filename={filename} />;
  }
  if (state.status === "loading") {
    return <PreviewPlaceholder />;
  }
  return (
    <PdfPages
      className="h-[56svh] max-h-[44rem] border-b bg-panel"
      pdf={state.pdf}
      title={filename}
    />
  );
}
