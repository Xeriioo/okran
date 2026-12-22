import { IconCheck } from "@tabler/icons-react";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import type { FileEntry } from "@tessera/upload";
import { AnimatePresence, motion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { fileKindOf } from "./file-kind";
import { FileSheet } from "./file-sheet";

/** Rows on screen at once. With more files the list follows the one being sent. */
const LISTED = 4;

/**
 * Where the upload stands, from its overall percentage. Files go one at a time
 * and each weighs the same in it, so the whole part is the number of files
 * sent and the remainder is how far the current one is.
 */
export function sendingAt(progress: number, count: number) {
  const position = (Math.min(Math.max(progress, 0), 100) / 100) * count;
  // The last file's 100% can land a hair under a whole number
  const index = Math.floor(position + 1e-6);
  return { fraction: Math.max(0, position - index), index };
}

/** The files on their way, each with its own progress, and what stopped them if they were. */
export function SendingFiles({
  failure,
  files,
  progress,
}: {
  failure: string | null;
  files: FileEntry[];
  progress: number;
}) {
  const { fraction, index: current } = sendingAt(progress, files.length);
  const start = Math.max(0, Math.min(current - 1, files.length - LISTED));
  const shown = files.slice(start, start + LISTED);
  const hidden = files.length - start - shown.length;
  const total = files.reduce((sum, { file }) => sum + file.size, 0);

  return (
    <motion.div
      animate={{ height: "auto", opacity: 1 }}
      className="overflow-hidden"
      initial={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT }}
    >
      {files.length > 1 && (
        <div className="flex items-baseline justify-between gap-3 pt-4 text-muted-foreground text-sm tabular-nums">
          <span>{m.share_file_count({ count: files.length })}</span>
          <span>{formatBytes(total)}</span>
        </div>
      )}
      <ul className="relative flex flex-col pt-1">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((entry, offset) => {
            const index = start + offset;
            return (
              <motion.li
                animate={{ opacity: 1 }}
                className="flex min-w-0 items-start gap-3.5 py-2.5"
                exit={{ opacity: 0 }}
                initial={{ opacity: 0 }}
                // Two files can have the same path when dropped together
                key={`${index}-${entry.path}`}
                layout="position"
                transition={{ duration: 0.3, ease: EASE_OUT }}
              >
                <FileSheet
                  className="h-10"
                  mark={fileKindOf(entry.file.name)}
                />
                <SendingRow
                  failure={index === current ? failure : null}
                  file={entry.file}
                  fraction={index === current ? fraction : null}
                  sent={index < current}
                />
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {hidden > 0 && (
        <p className="pb-1 text-muted-foreground text-sm tabular-nums">
          {m.upload_shared_files_more({ count: hidden })}
        </p>
      )}
    </motion.div>
  );
}

function SendingRow({
  failure,
  file,
  fraction,
  sent,
}: {
  failure: string | null;
  file: File;
  /** How far this file is, or `null` while it is not the one being sent. */
  fraction: number | null;
  sent: boolean;
}) {
  const moving = failure === null ? fraction : null;
  const detail =
    moving === null
      ? formatBytes(file.size)
      : m.upload_progress_of({
          sent: formatBytes(Math.round(file.size * moving)),
          total: formatBytes(file.size),
        });
  return (
    <div className="flex min-h-10 min-w-0 flex-1 flex-col justify-center gap-1">
      <div className="flex min-w-0 items-baseline gap-3 text-sm">
        <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
        {moving !== null && (
          <span
            aria-hidden="true"
            className="shrink-0 text-muted-foreground tabular-nums"
          >
            {Math.floor(moving * 100)}%
          </span>
        )}
        {sent && (
          <motion.span
            animate={{ opacity: 1, x: 0 }}
            className="flex shrink-0 items-center gap-1 self-center text-muted-foreground"
            initial={{ opacity: 0, x: -4 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <IconCheck className="text-primary" size={15} stroke={2.25} />
            {m.upload_sent()}
          </motion.span>
        )}
      </div>
      {moving !== null && (
        <motion.div
          animate={{ height: "auto", opacity: 1 }}
          initial={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          <DitherBar fraction={moving} name={file.name} />
        </motion.div>
      )}
      <span
        className={cn(
          "text-xs tabular-nums",
          failure ? "text-destructive" : "text-muted-foreground"
        )}
        role={failure ? "alert" : undefined}
      >
        {failure ?? detail}
      </span>
    </div>
  );
}

/** A thin bar whose leading end breaks up into dots, like the surface above it. */
function DitherBar({ fraction, name }: { fraction: number; name: string }) {
  return (
    <div className="relative h-1 overflow-hidden rounded-full bg-muted">
      <progress
        aria-label={name}
        className="sr-only"
        max={100}
        value={Math.floor(fraction * 100)}
      />
      <div
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: `translateX(${(fraction - 1) * 100}%)` }}
      >
        <div className="absolute inset-y-0 right-6 left-0 bg-foreground" />
        <div
          className="absolute inset-y-0 right-3 w-3 bg-foreground"
          style={{
            mask: "conic-gradient(#000 25%, #0000 0 50%, #000 0 75%, #0000 0) 0 0 / 4px 4px",
          }}
        />
        <div
          className="absolute inset-y-0 right-0 w-3 bg-foreground"
          style={{ mask: "conic-gradient(#000 25%, #0000 0) 0 0 / 4px 4px" }}
        />
      </div>
    </div>
  );
}
