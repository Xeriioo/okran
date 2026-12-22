import { AudioPlayer } from "@/components/audio-player/audio-player";
import type { FilePreviewProps } from "@/routes/_site/s/$code/-components/file-previews/types";

/** The player without its own frame or caption: the ticket is the frame, and names the file right below. */
export function AudioPreview({ filename, url }: FilePreviewProps) {
  return (
    <div className="border-b bg-muted/60 p-2 dark:bg-background/40 [&_figcaption]:sr-only [&_figure]:border-0 [&_figure]:bg-transparent">
      <AudioPlayer src={url} title={filename} />
    </div>
  );
}
