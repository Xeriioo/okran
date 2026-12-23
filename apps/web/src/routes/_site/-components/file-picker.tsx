import type { FileEntry } from "@tessera/upload";
import { useRef } from "react";

/** Opens the browser's file or folder picker. Render `input` once, anywhere. */
export function useFilePicker(
  onSelectFiles: (entries: FileEntry[]) => void,
  accept = "*/*"
) {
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
      accept={accept}
      className="hidden"
      multiple
      onChange={handleInputChange}
      ref={inputRef}
      type="file"
    />
  );

  return { input, open };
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
