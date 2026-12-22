import { cn } from "@tessera/ui/lib/utils";

import { ALERT_TEXT } from "@/components/admin/tone";
import type { LogEntry, LogLevel } from "@/lib/admin/log-entries";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";
import { useAppearanceStore } from "@/stores/appearance";

import { CopyButton } from "./copy-button";

/**
 * How loud each level is. Nearly every line is `info`, so weight and ink tell the few
 * that matter apart, and only an error has a colour.
 */
export const LEVEL_TEXT: Record<LogLevel, string> = {
  debug: "text-muted-foreground",
  error: cn("font-semibold", ALERT_TEXT),
  info: "text-muted-foreground",
  trace: "text-muted-foreground",
  warn: "font-semibold text-foreground",
};

interface LogRowProps {
  entry: LogEntry;
  selected: boolean;
  formatTime: (iso: string) => string;
  onSelect: (entry: LogEntry) => void;
}

/**
 * One line, cut off at the edge, at a fixed height so the list can place it
 * without measuring. Pressing it opens the whole line; the copy button beside it
 * copies without opening.
 *
 * The copy button is a sibling of the row's button, not inside it: a button
 * cannot hold a button.
 */
export function LogRow({ entry, selected, formatTime, onSelect }: LogRowProps) {
  const fields = Object.entries(entry.fields);

  return (
    <div
      className={cn(
        "group/row flex h-full items-center border-b hover:bg-muted/50",
        selected && "bg-muted",
        entry.level === "error" && !selected && "bg-destructive/5"
      )}
    >
      <button
        aria-label={m.logs_open_line({ time: formatTime(entry.time) })}
        className="flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-sm px-2 text-left font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
        onClick={() => onSelect(entry)}
        type="button"
      >
        <time
          className="shrink-0 text-muted-foreground tabular-nums"
          dateTime={entry.time}
        >
          {formatTime(entry.time)}
        </time>
        <span className={cn("w-10 shrink-0", LEVEL_TEXT[entry.level])}>
          {entry.level}
        </span>
        <span className="min-w-0 flex-1 truncate">
          <span className="text-muted-foreground">{entry.target} </span>
          {entry.message}
          {fields.length > 0 && (
            <span className="text-muted-foreground">
              {" "}
              {fields
                .map(([key, value]) => `${key}=${formatValue(value)}`)
                .join(" ")}
            </span>
          )}
        </span>
      </button>
      <CopyButton
        className="mr-1 shrink-0 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
        label={m.logs_copy_line()}
        text={() => lineAsJson(entry)}
      />
    </div>
  );
}

export function formatValue(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** The line as the file holds it: one JSON object. */
export function lineAsJson(entry: LogEntry): string {
  return JSON.stringify(entry);
}

/**
 * Wall-clock time with milliseconds, in the reader's zone and clock format:
 * lines come close together, so the shared formatter's minutes are too coarse.
 * One formatter for the whole list, since building one per row is slow.
 */
export function useLogTimeFormat(): (iso: string) => string {
  const timeFormat = useAppearanceStore((state) => state.timeFormat);
  const formatter = new Intl.DateTimeFormat(getLocale(), {
    fractionalSecondDigits: 3,
    hour: "2-digit",
    hour12: timeFormat === "auto" ? undefined : timeFormat === "12h",
    minute: "2-digit",
    second: "2-digit",
  });
  return (iso) => formatter.format(new Date(iso));
}
