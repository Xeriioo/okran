import { IconCloudUpload } from "@tabler/icons-react";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import type { FileEntry } from "@tessera/upload";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { DitherField } from "./dither-field";
import { extensionOf, fileKindOf } from "./file-kind";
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

/** Up to three sheets, one per kind of file, so a mixed drop looks mixed. */
function sheetsFor(files: FileEntry[]) {
  const kinds = new Map(
    files.map(({ file }) => [fileKindOf(file.name), extensionOf(file.name)])
  );
  const sheets = [...kinds].slice(0, 3);
  // Several files of one kind are still a pile
  const [only] = sheets;
  return only && sheets.length === 1 && files.length > 1
    ? [only, only]
    : sheets;
}

const FANS: Record<number, { rotate: number; x: number }[]> = {
  1: [{ rotate: 0, x: 0 }],
  2: [
    { rotate: -7, x: -26 },
    { rotate: 6, x: 26 },
  ],
  3: [
    { rotate: -10, x: -52 },
    { rotate: 10, x: 52 },
    { rotate: 0, x: 0 },
  ],
};

/**
 * Where files land. The surface gives way under a dragged file, and once they
 * are let go it holds them while they are sent, so nothing changes place.
 * The whole ticket takes the drop, not only this part of it.
 */
export function DropZone({
  disabled,
  dragging,
  files,
  maxBytes,
  onClick,
}: {
  disabled?: boolean;
  dragging: boolean;
  /** What is being sent, or empty while waiting for a drop. */
  files: FileEntry[];
  maxBytes?: number;
  onClick: () => void;
}) {
  const holding = files.length > 0;
  // One ring per drop: raised on the render where the files arrive
  const [drop, setDrop] = useState({ holding, pulse: 0 });
  if (drop.holding !== holding) {
    setDrop({ holding, pulse: drop.pulse + (holding ? 1 : 0) });
  }

  return (
    <button
      className={cn(
        "group relative flex h-46 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border bg-muted/50 outline-none transition-[background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none dark:bg-muted/40",
        dragging
          ? "bg-muted shadow-[inset_0_2px_10px_rgb(0_0_0/0.10)] dark:bg-background/50 dark:shadow-[inset_0_2px_14px_rgb(0_0_0/0.45)]"
          : "hover:bg-muted/80 dark:hover:bg-muted/60"
      )}
      disabled={disabled || holding}
      onClick={onClick}
      type="button"
    >
      <DitherField active={dragging} pulse={drop.pulse} />
      <AnimatePresence initial={false} mode="popLayout">
        {holding ? (
          <motion.span
            animate={{ y: 0 }}
            className="absolute inset-x-0 top-9 flex justify-center"
            exit={{ opacity: 0, y: 24 }}
            initial={{ y: 150 }}
            key="files"
            transition={{ duration: 0.6, ease: EASE_OUT }}
          >
            {sheetsFor(files).map(([mark, label], index, sheets) => {
              const place = FANS[sheets.length]?.[index];
              return (
                <motion.span
                  animate={place}
                  className="absolute top-0 origin-bottom"
                  initial={{ rotate: 0, x: 0 }}
                  // The pile of one kind repeats it
                  // oxlint-disable-next-line react/no-array-index-key
                  key={`${index}-${mark}`}
                  transition={{ delay: 0.12, duration: 0.6, ease: EASE_OUT }}
                >
                  <FileSheet className="w-28" label={label} mark={mark} />
                </motion.span>
              );
            })}
          </motion.span>
        ) : (
          <motion.span
            animate={{ opacity: 1, scale: dragging ? 0.97 : 1 }}
            className="relative flex flex-col items-center"
            exit={{ opacity: 0, scale: 0.94 }}
            initial={{ opacity: 0, scale: 0.97 }}
            key="empty"
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
            <span className="flex size-12 items-center justify-center rounded-xl border bg-card shadow-xs">
              <IconCloudUpload size={22} stroke={1.75} />
            </span>
            <span className="sr-only">{m.upload_choose_files()}</span>
            {!disabled && (
              <>
                <span className="mt-4 font-medium text-sm pointer-coarse:hidden">
                  {m.upload_drop_here()}
                </span>
                {maxBytes !== undefined && (
                  <span className="mt-1 text-muted-foreground text-sm tabular-nums pointer-coarse:mt-4">
                    {/* A limit is a round number, "10 GB" rather than "10.0 GB" */}
                    {m.upload_size_limit({
                      size: formatBytes(maxBytes).replace(".0 ", " "),
                    })}
                  </span>
                )}
              </>
            )}
          </motion.span>
        )}
      </AnimatePresence>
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
