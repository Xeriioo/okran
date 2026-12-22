import { Button } from "@tessera/ui/components/button";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import { Download } from "lucide-react";

import * as m from "@/paraglide/messages";
import {
  extensionOf,
  fileKindOf,
  splitPath,
} from "@/routes/_site/-components/file-kind";
import { FileSheet } from "@/routes/_site/-components/file-sheet";

import { useScrollFade } from "./use-scroll-fade";

export interface ListedFile {
  id: number;
  path: string;
  sizeBytes: number;
}

/** Rows shown before the list scrolls: half a row more, so it is plain there is more. */
const LIST_HEIGHT = "max-h-[min(21.5rem,46svh)]";
/** Characters kept from the end of a long name, so "(2)" or "-final" stays readable. */
const TAIL_LENGTH = 6;

/** Everything in the share. Scrolls inside the ticket, so the download button never leaves the screen. */
export function FileList({
  disabled,
  files,
  onDownload,
}: {
  disabled?: boolean;
  files: ListedFile[];
  /** Only when the files can be taken one at a time. */
  onDownload?: (id: number) => void;
}) {
  const { fade, props } = useScrollFade();
  const shared = sharedFolder(files);

  return (
    <ul
      aria-label={m.share_file_count({ count: files.length })}
      className={cn(
        "flex flex-col overflow-y-auto overscroll-contain border-t px-5 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-6",
        LIST_HEIGHT,
        fade
      )}
      {...props}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scroll container has to be reachable by keyboard
      tabIndex={0}
    >
      {files.map((file) => {
        const { folder, name } = splitPath(file.path);
        return (
          <li
            className="flex min-h-13 shrink-0 items-center gap-3 border-b py-2 last:border-b-0"
            key={file.id}
          >
            <FileSheet className="h-8" mark={fileKindOf(name)} />
            <div className="min-w-0 flex-1">
              <FileName name={name} />
              {folder && folder !== shared && (
                <p className="truncate text-muted-foreground text-xs">
                  {folder}
                </p>
              )}
            </div>
            <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
              {formatBytes(file.sizeBytes)}
            </span>
            {onDownload && (
              <Button
                aria-label={`${m.share_download()} ${name}`}
                className="-mr-3 size-10"
                disabled={disabled}
                onClick={() => onDownload(file.id)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <Download />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One line, cut in the middle: the end of a name is what tells `scan-01.pdf` from `scan-02.pdf`. */
function FileName({ name }: { name: string }) {
  const tail = extensionOf(name).length + 1 + TAIL_LENGTH;
  const cut = Math.max(name.length - tail, 0);
  return (
    <p className="flex text-sm" title={name}>
      <span className="truncate whitespace-pre">{name.slice(0, cut)}</span>
      <span className="shrink-0 whitespace-pre">{name.slice(cut)}</span>
    </p>
  );
}

/** The folder every file sits in, which the title already names. */
function sharedFolder(files: ListedFile[]): string | null {
  const folders = new Set(files.map((file) => splitPath(file.path).folder));
  const [only] = folders;
  return folders.size === 1 && only ? only : null;
}
