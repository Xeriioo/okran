import { IconCheck, IconPlus, IconX } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import type { FileEntry } from "@tessera/upload";
import { AnimatePresence, motion } from "motion/react";

import { acceptAttribute } from "@/lib/file-types";
import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";
import { useFilePicker } from "@/routes/_site/-components/file-picker";

/**
 * What a request expects, one line each, and the file chosen for it. A drop
 * anywhere on the page finds its own line; the button on a line fills that one.
 */
export function ExpectedFiles({
  accepts,
  files,
  held,
  items,
  onAdd,
  onRemove,
}: {
  accepts: string[];
  files: FileEntry[];
  /** Something is being dragged over the page. */
  held: boolean;
  items: string[];
  onAdd: (entries: FileEntry[], item?: string) => void;
  onRemove: (entry: FileEntry) => void;
}) {
  const others = files.filter(({ item }) => item === undefined);
  return (
    <ul className="divide-y divide-raised-border">
      {items.map((item) => (
        <Expected
          accepts={accepts}
          files={files.filter((entry) => entry.item === item)}
          held={held}
          key={item}
          name={item}
          onAdd={(entries) => onAdd(entries, item)}
          onRemove={onRemove}
        />
      ))}
      <Expected
        accepts={accepts}
        files={others}
        held={false}
        name={m.request_item_other()}
        onAdd={(entries) => onAdd(entries)}
        onRemove={onRemove}
        optional
      />
    </ul>
  );
}

function Expected({
  accepts,
  files,
  held,
  name,
  onAdd,
  onRemove,
  optional = false,
}: {
  accepts: string[];
  files: FileEntry[];
  held: boolean;
  name: string;
  onAdd: (entries: FileEntry[]) => void;
  onRemove: (entry: FileEntry) => void;
  /** Nothing is missing while it is empty. */
  optional?: boolean;
}) {
  const picker = useFilePicker(onAdd, acceptAttribute(accepts));
  const filled = files.length > 0;
  return (
    <li
      className={cn(
        "flex flex-col px-4 py-2 transition-colors sm:px-5",
        held && !filled && "bg-tile/60"
      )}
    >
      {picker.input}
      <div className="flex min-h-10 items-center gap-3">
        {!optional && <Mark filled={filled} />}
        <span
          className={cn(
            "min-w-0 flex-1 text-[0.9375rem] leading-snug wrap-anywhere",
            optional && "text-muted-foreground"
          )}
        >
          {name}
        </span>
        <Button
          aria-label={m.request_item_choose_aria({ name })}
          className="h-8.5 shrink-0 rounded-[0.8125rem] px-3 font-normal pointer-coarse:h-10"
          onClick={() => picker.open()}
          type="button"
          variant={filled || optional ? "ghost" : "outline"}
        >
          {filled || optional ? <IconPlus /> : null}
          {filled || optional
            ? m.request_item_add_more()
            : m.request_item_choose()}
        </Button>
      </div>
      <AnimatePresence initial={false}>
        {files.map((entry) => (
          <motion.div
            animate={{ height: "auto", opacity: 1 }}
            className="overflow-hidden"
            exit={{ height: 0, opacity: 0 }}
            initial={{ height: 0, opacity: 0 }}
            key={`${entry.path}-${entry.file.size}-${entry.file.lastModified}`}
            transition={{ duration: 0.22, ease: EASE_OUT }}
          >
            <div
              className={cn(
                "flex min-h-9 items-center gap-2 text-muted-foreground text-sm",
                !optional && "pl-7.5"
              )}
            >
              <span className="min-w-0 truncate" title={entry.path}>
                {entry.file.name}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatBytes(entry.file.size)}
              </span>
              <Button
                aria-label={m.request_item_remove_aria({
                  name: entry.file.name,
                })}
                className="ml-auto pointer-coarse:size-10"
                onClick={() => onRemove(entry)}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <IconX />
              </Button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </li>
  );
}

/** An empty ring, ticked once there is a file. */
function Mark({ filled }: { filled: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-4.5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200",
        filled
          ? "border-transparent bg-success text-background"
          : "border-muted-foreground/60"
      )}
    >
      {filled && <IconCheck size={12} stroke={3} />}
    </span>
  );
}
