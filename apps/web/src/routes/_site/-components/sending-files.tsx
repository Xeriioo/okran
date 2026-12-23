import { Button } from "@okran/ui/components/button";
import { DitherBar } from "@okran/ui/components/dots/dither-bar";
import { formatBytes } from "@okran/ui/lib/format";
import { cn } from "@okran/ui/lib/utils";
import type { FileEntry } from "@okran/upload";
import { IconCheck, IconReload, IconX } from "@tabler/icons-react";
import { AnimatePresence, motion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { FileTile, tileMarkOf } from "./file-tile";
import { sendingAt } from "./sending-at";
import { useTransferRate } from "./transfer-rate";
import type { TransferRate } from "./transfer-rate";

/** Rows on screen at once. With more files the list follows the one being sent. */
const LISTED = 4;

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
  const rate = useTransferRate(progress, files, failure === null);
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
                  rate={rate}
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
  rate,
}: {
  failed: boolean;
  file: File;
  /** How far this file is, or `null` while it is not the one being sent. */
  fraction: number | null;
  rate: TransferRate | null;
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
          <DitherBar fraction={moving} live name={file.name} />
        </motion.div>
      )}
      <span
        className={cn(
          "flex min-w-0 justify-between gap-3 text-sm tabular-nums leading-5",
          failed ? "text-destructive" : "text-muted-foreground"
        )}
      >
        <span className="truncate">{failed ? m.upload_failed() : detail}</span>
        {moving !== null && rate && (
          <span className="shrink-0">
            <span className="max-sm:hidden">
              {m.upload_speed({ size: formatBytes(rate.bytesPerSecond) })}
              {" · "}
            </span>
            {timeLeft(rate.secondsLeft)}
          </span>
        )}
      </span>
    </div>
  );
}

function timeLeft(seconds: number): string {
  if (seconds < 60) {
    return m.upload_seconds_left({ count: Math.max(1, Math.ceil(seconds)) });
  }
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) {
    return m.upload_minutes_left({ count: minutes });
  }
  return m.upload_hours_left({
    hours: Math.floor(minutes / 60),
    minutes: minutes % 60,
  });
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
