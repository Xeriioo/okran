import { cn } from "@tessera/ui/lib/utils";
import type { FileEntry } from "@tessera/upload";
import { useRef } from "react";

import * as m from "@/paraglide/messages";

import { FileSheet } from "./file-sheet";

/** Opens the browser's file or folder picker. Render `input` once, anywhere. */
export function useFilePicker(onSelectFiles: (entries: FileEntry[]) => void) {
  const inputRef = useRef<HTMLInputElement>(null);

  const open = (folderMode = false) => {
    if (inputRef.current) {
      inputRef.current.webkitdirectory = folderMode;
      inputRef.current.click();
    }
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { files } = event.target;
    const entries = files ? filesToEntries(files) : [];
    event.target.value = "";
    if (entries.length > 0) {
      onSelectFiles(entries);
    }
  };

  const input = (
    <input
      accept="*/*"
      className="hidden"
      multiple
      onChange={handleInputChange}
      ref={inputRef}
      type="file"
    />
  );

  return { input, open };
}

const SHEET =
  "absolute bottom-0 left-1/2 w-22 origin-bottom transition-transform duration-300 ease-out motion-reduce:transition-none";

/**
 * Three sheets waiting on the ticket. They fan out under the pointer and lift
 * when files are held over the ticket, which takes the drop anywhere on it.
 */
export function DropZone({
  disabled,
  dragging,
  onClick,
}: {
  disabled?: boolean;
  dragging: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="group flex w-full cursor-pointer flex-col items-center gap-5 rounded-lg pt-7 pb-3 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span
        className={cn(
          "relative block h-30 w-56 transition-transform duration-300 ease-out motion-reduce:transition-none",
          dragging && "-translate-y-2"
        )}
      >
        <FileSheet
          className={cn(
            SHEET,
            dragging
              ? "-translate-x-[125%] -rotate-14"
              : "-translate-x-[95%] -rotate-9 group-hover:-translate-x-[108%] group-hover:-rotate-12"
          )}
          mark="image"
        />
        <FileSheet
          className={cn(
            SHEET,
            dragging
              ? "translate-x-[25%] rotate-14"
              : "-translate-x-[5%] rotate-9 group-hover:translate-x-[8%] group-hover:rotate-12"
          )}
          mark="archive"
        />
        <FileSheet
          className={cn(
            SHEET,
            "-translate-x-1/2",
            dragging ? "-translate-y-2" : "-translate-y-1"
          )}
          mark="document"
        />
      </span>
      {!disabled && (
        <span className="text-muted-foreground text-sm">
          {m.upload_button_drop_or_click()}
        </span>
      )}
    </button>
  );
}

function filesToEntries(files: FileList): FileEntry[] {
  const entries: FileEntry[] = [];
  for (const file of files) {
    const relativePath = (file as File & { webkitRelativePath?: string })
      .webkitRelativePath;
    entries.push({ file, path: relativePath || file.name });
  }
  return entries;
}

async function readAllEntries(
  reader: FileSystemDirectoryReader
): Promise<FileSystemEntry[]> {
  const all: FileSystemEntry[] = [];
  for (;;) {
    // readEntries returns at most 100 entries per call, through a callback-only
    // API, so it is called in sequence until it returns an empty array.
    // oxlint-disable-next-line no-await-in-loop, promise/avoid-new -- see above
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });
    if (batch.length === 0) {
      break;
    }
    all.push(...batch);
  }
  return all;
}

function readEntryFile(entry: FileSystemFileEntry): Promise<File> {
  // oxlint-disable-next-line promise/avoid-new -- FileSystemFileEntry.file only exposes a callback API
  return new Promise((resolve, reject) => {
    entry.file(resolve, reject);
  });
}

function stripLeadingSlash(path: string): string {
  return path.startsWith("/") ? path.slice(1) : path;
}

async function walkEntry(entry: FileSystemEntry): Promise<FileEntry[]> {
  if (entry.isFile) {
    const file = await readEntryFile(entry as FileSystemFileEntry);
    return [{ file, path: stripLeadingSlash(entry.fullPath) }];
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const children = await readAllEntries(reader);
    const nested = await Promise.all(children.map(walkEntry));
    return nested.flat();
  }
  return [];
}

export async function entriesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<FileEntry[]> {
  const items = [...dataTransfer.items];
  const fsEntries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (fsEntries.length === 0) {
    return filesToEntries(dataTransfer.files);
  }

  const nested = await Promise.all(fsEntries.map(walkEntry));
  return nested.flat();
}
