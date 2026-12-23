import { languageFromPath } from "@tessera/upload/languages";

import { extensionOf } from "@/routes/_site/-components/file-kind";

import { MAX_TEXT_BYTES } from "./use-text-content";

export type ViewedKind = "audio" | "code" | "image" | "pdf" | "svg" | "video";

/** A file of a share the page can show, not only hand over. */
export interface ViewedFile {
  id: number;
  kind: ViewedKind;
  name: string;
  /** Its thumbnail, when the sender's browser made one. */
  thumb?: string;
  url: string;
}

const KINDS: Record<Exclude<ViewedKind, "code">, readonly string[]> = {
  audio: ["mp3", "m4a", "aac", "wav", "flac", "ogg", "oga", "opus", "weba"],
  image: ["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp"],
  pdf: ["pdf"],
  svg: ["svg"],
  video: ["mp4", "m4v", "webm", "mov", "mkv", "ogv"],
};

/** How the page shows a file, going by its name. `null` when it cannot. */
export function viewedKindOf(
  filename: string,
  sizeBytes: number
): ViewedKind | null {
  const extension = extensionOf(filename).toLowerCase();
  const found = Object.entries(KINDS).find(([, extensions]) =>
    extensions.includes(extension)
  );
  if (found) {
    return found[0] as ViewedKind;
  }
  return sizeBytes <= MAX_TEXT_BYTES && languageFromPath(filename)
    ? "code"
    : null;
}
