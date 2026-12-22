import { IconCheck, IconReload, IconX } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import type { FileEntry } from "@tessera/upload";
import { AnimatePresence, motion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { FileTile, tileMarkOf } from "./file-tile";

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
  onCancel,
  onDiscard,
  onRetry,
  progress,
}: {
  failure: string | null;
  files: FileEntry[];
  onCancel: () => void;
  onDiscard: () => void;
  onRetry: () => void;
  progress: number;
}) {
  const { fraction, index: current } = sendingAt(progress, files.length);
  const start = Math.max(0, Math.min(current - 1, files.length - LISTED));
  const shown = files.slice(start, start + LISTED);
  const hidden = files.length - start - shown.length;
  const stopLabel = failure
    ? m.upload_shared_files_discard()
    : m.common_cancel();
  const handleStop = failure ? onDiscard : onCancel;

  return (
    <div>
      {files.length > 1 && (
        <div className="flex items-center justify-between gap-3 pb-2">
          <p className="text-muted-foreground text-sm tabular-nums">
            {m.share_file_count({ count: files.length })}
          </p>
          <Button
            className="h-8.5 rounded-[0.8125rem] px-3 font-normal text-muted-foreground pointer-coarse:h-10"
            onClick={handleStop}
            type="button"
            variant="outline"
          >
            {stopLabel}
          </Button>
        </div>
      )}
      <ul className="relative flex flex-col">
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((entry, offset) => {
            const index = start + offset;
            const stopped = index === current && failure !== null;
            return (
              <motion.li
                animate={{ opacity: 1 }}
                className="flex min-w-0 items-center gap-3.5 py-2.5"
                exit={{ opacity: 0 }}
                initial={{ opacity: 0 }}
                // Two files can have the same path when dropped together
                key={`${index}-${entry.path}`}
                layout="position"
                transition={{ duration: 0.3, ease: EASE_OUT }}
              >
                <FileTile failed={stopped} mark={tileMarkOf(entry.file.name)} />
                <SendingRow
                  failed={stopped}
                  file={entry.file}
                  fraction={index === current ? fraction : null}
                />
                {index < current && <SentMark />}
                {stopped && (
                  <RowButton label={m.upload_retry()} onClick={onRetry}>
                    <IconReload />
                  </RowButton>
                )}
                {files.length === 1 && (
                  <RowButton label={stopLabel} onClick={handleStop}>
                    <IconX />
                  </RowButton>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {failure && (
        <p
          className="pt-1 text-pretty text-muted-foreground text-sm"
          role="alert"
        >
          {failure}
        </p>
      )}
      {hidden > 0 && (
        <p className="pt-1 text-muted-foreground text-sm tabular-nums">
          {m.upload_shared_files_more({ count: hidden })}
        </p>
      )}
    </div>
  );
}

function RowButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-label={label}
      className="size-9 shrink-0 rounded-full text-muted-foreground hover:text-foreground pointer-coarse:size-11 [&_svg]:size-4.5"
      onClick={onClick}
      title={label}
      type="button"
      variant="ghost"
    >
      {children}
    </Button>
  );
}

function SendingRow({
  failed,
  file,
  fraction,
}: {
  failed: boolean;
  file: File;
  /** How far this file is, or `null` while it is not the one being sent. */
  fraction: number | null;
}) {
  const moving = failed ? null : fraction;
  const detail =
    moving === null
      ? formatBytes(file.size)
      : m.upload_progress_of({
          sent: formatBytes(Math.round(file.size * moving)),
          total: formatBytes(file.size),
        });
  return (
    <div className="flex min-h-10 min-w-0 flex-1 flex-col justify-center">
      <div className="flex min-w-0 items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-[0.9375rem] leading-5">
          {file.name}
        </span>
        {moving !== null && (
          <span
            aria-hidden="true"
            className="shrink-0 text-muted-foreground text-sm tabular-nums"
          >
            {Math.floor(moving * 100)}%
          </span>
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
          "text-sm tabular-nums leading-5",
          failed ? "text-destructive" : "text-muted-foreground"
        )}
      >
        {failed ? m.upload_failed() : detail}
      </span>
    </div>
  );
}

function SentMark() {
  return (
    <motion.span
      animate={{ opacity: 1, x: 0 }}
      className="flex shrink-0 items-center gap-1.5 text-sm text-success"
      initial={{ opacity: 0, x: -4 }}
      transition={{ duration: 0.25, ease: EASE_OUT }}
    >
      <IconCheck size={15} stroke={2} />
      {m.upload_sent()}
    </motion.span>
  );
}

/** A thin bar whose leading end breaks up into dots, like the surface above it. */
function DitherBar({ fraction, name }: { fraction: number; name: string }) {
  return (
    <div className="relative my-1.5 h-1 overflow-hidden rounded-full bg-tile">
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
