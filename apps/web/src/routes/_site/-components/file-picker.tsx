import { IconCloudUpload } from "@tabler/icons-react";
import { formatBytes } from "@tessera/ui/lib/format";
import type { FileEntry } from "@tessera/upload";
import { motion } from "motion/react";
import { useRef, useState } from "react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { DitherField } from "./dither-field";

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

/**
 * Where files land: the raised layer of the panel, giving way under a dragged
 * file. It stays as it is while they are sent, so nothing changes place. The
 * whole panel takes the drop, not only this part of it.
 */
export function DropZone({
  disabled,
  dragging,
  holding,
  maxBytes,
  onClick,
}: {
  disabled?: boolean;
  dragging: boolean;
  /** Files are being sent, so it takes no others. */
  holding: boolean;
  maxBytes?: number;
  onClick: () => void;
}) {
  // One ripple per drop: raised on the render where the files arrive
  const [drop, setDrop] = useState({ holding, pulse: 0 });
  if (drop.holding !== holding) {
    setDrop({ holding, pulse: drop.pulse + (holding ? 1 : 0) });
  }

  return (
    <button
      className="group relative flex h-52 w-full cursor-pointer flex-col items-center justify-center rounded-[1.0625rem] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none"
      disabled={disabled || holding}
      onClick={onClick}
      type="button"
    >
      <DitherField active={dragging} pulse={drop.pulse} />
      <motion.span
        animate={{ scale: dragging ? 0.97 : 1 }}
        className="relative flex flex-col items-center px-6"
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-tile transition-colors group-hover:bg-accent">
          <IconCloudUpload size={22} stroke={1.6} />
        </span>
        {!disabled && (
          <>
            <span className="mt-4.5 text-base pointer-coarse:hidden">
              {m.upload_drop_here()}{" "}
              <span className="underline decoration-muted-foreground/60 underline-offset-4 transition-colors group-hover:decoration-foreground">
                {m.upload_browse()}
              </span>
            </span>
            <span className="mt-4.5 hidden text-base pointer-coarse:block">
              {m.upload_choose_files()}
            </span>
            {maxBytes !== undefined && (
              <span className="mt-1 text-muted-foreground text-sm tabular-nums">
                {/* A limit is a round number, "10 GB" rather than "10.0 GB" */}
                {m.upload_size_limit({
                  size: formatBytes(maxBytes).replace(".0 ", " "),
                })}
              </span>
            )}
          </>
        )}
      </motion.span>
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
