import type { FileEntry } from "@tessera/upload";

import type { TileMark } from "./file-tile";

/** What can be told about files before they are dropped: how many, and maybe what kind. */
export interface HeldFiles {
  count: number;
  /** `null` when the browser or the system does not say, as for a folder. */
  mark: TileMark | null;
}

const MARKS: [prefix: string, mark: TileMark][] = [
  ["image/", "image"],
  ["video/", "video"],
  ["audio/", "audio"],
  ["application/pdf", "pdf"],
  ["application/zip", "archive"],
  ["application/x-zip", "archive"],
  ["application/x-7z", "archive"],
  ["application/gzip", "archive"],
  ["text/csv", "table"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml", "table"],
  ["text/", "document"],
];

/** The files being dragged, or `null` when it is something else, such as selected text. */
export function heldFiles(dataTransfer: DataTransfer | null): HeldFiles | null {
  if (!dataTransfer?.types.includes("Files")) {
    return null;
  }
  const files = [...dataTransfer.items].filter((item) => item.kind === "file");
  const type = files[0]?.type ?? "";
  const mark = MARKS.find(([prefix]) => type.startsWith(prefix))?.[1] ?? null;
  // Safari lists nothing until the drop, but there is at least one
  return { count: Math.max(files.length, 1), mark };
}

/**
 * Files on the clipboard. A screenshot always arrives as "image.png", so those
 * are named by when they were pasted, to tell them apart later.
 */
export function pastedEntries(
  clipboard: DataTransfer | null,
  now: Date
): FileEntry[] {
  return [...(clipboard?.files ?? [])].map((pasted) => {
    if (pasted.name !== "image.png") {
      return { file: pasted, path: pasted.name };
    }
    const name = `image-${stamp(now)}.png`;
    return {
      file: new File([pasted], name, { type: pasted.type }),
      path: name,
    };
  });
}

const two = (value: number) => String(value).padStart(2, "0");

/** Local date and time that are safe in a file name: 2026-12-22-193005. */
function stamp(now: Date): string {
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())];
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two);
  return `${day.join("-")}-${time.join("")}`;
}
