import { DotGlyph } from "@okran/ui/components/dots/dot-glyph";
import { DotSurface } from "@okran/ui/components/dots/dot-surface";
import { formatBytes } from "@okran/ui/lib/format";
import { IconCheck, IconCloudUpload } from "@tabler/icons-react";
import { motion } from "motion/react";
import { useState } from "react";

import { EASE_OUT } from "@/lib/motion";
import * as m from "@/paraglide/messages";

import { MARKS } from "./file-tile";
import type { HeldFiles } from "./held-files";

const PASTE_KEYS = /Mac|iPhone|iPad/u.test(navigator.userAgent)
  ? "⌘V"
  : "Ctrl V";

/**
 * Where files land: the raised layer of the panel, giving way under a dragged
 * file and filling up while files are sent. It keeps its size throughout, so
 * nothing changes place. The whole page takes the drop, not only this part.
 */
export function DropZone({
  disabled,
  failed,
  held,
  maxBytes,
  onClick,
  progress,
}: {
  disabled?: boolean;
  /** Sending stopped where `progress` is. */
  failed: boolean;
  /** What is being dragged over the page. */
  held: HeldFiles | null;
  maxBytes?: number;
  onClick: () => void;
  /** How much is sent, as a percentage, or `null` while there is nothing to send. */
  progress: number | null;
}) {
  const sending = progress !== null;
  // One ripple per drop: raised on the render where the files arrive
  const [drop, setDrop] = useState({ count: 0, sending });
  if (drop.sending !== sending) {
    setDrop({ count: drop.count + (sending ? 1 : 0), sending });
  }

  return (
    <button
      className="group relative flex h-54 w-full cursor-pointer flex-col items-center justify-center rounded-[1.0625rem] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none"
      disabled={disabled || sending}
      onClick={onClick}
      type="button"
    >
      <DotSurface
        dragging={held !== null}
        level={(progress ?? 0) / 100}
        ripple={drop.count}
      />
      <motion.span
        animate={{ scale: held ? 0.97 : 1 }}
        className="relative flex flex-col items-center px-6"
        transition={{ duration: 0.25, ease: EASE_OUT }}
      >
        <DropGlyph failed={failed} held={held} progress={progress} />
        {!disabled && (
          <>
            <span className="mt-2 text-base pointer-coarse:hidden">
              {m.upload_drop_here()}{" "}
              <span className="underline decoration-muted-foreground/60 underline-offset-4 transition-colors group-hover:decoration-foreground">
                {m.upload_browse()}
              </span>
            </span>
            <span className="mt-2 hidden text-base pointer-coarse:block">
              {m.upload_choose_files()}
            </span>
            <span className="mt-1 text-muted-foreground text-sm tabular-nums">
              {maxBytes !== undefined &&
                // A limit is a round number, "10 GB" rather than "10.0 GB"
                m.upload_size_limit({
                  size: formatBytes(maxBytes).replace(".0 ", " "),
                })}
              <span className="pointer-coarse:hidden">
                {maxBytes !== undefined && ", "}
                {m.upload_paste_hint({ keys: PASTE_KEYS })}
              </span>
            </span>
          </>
        )}
      </motion.span>
    </button>
  );
}

/** A cloud, then what is held over it, then how much of it is sent, then a tick. */
function DropGlyph({
  failed,
  held,
  progress,
}: {
  failed: boolean;
  held: HeldFiles | null;
  progress: number | null;
}) {
  if (progress !== null && progress >= 100 && !failed) {
    return <DotGlyph icon={IconCheck} tone="success" />;
  }
  if (progress !== null) {
    return (
      <DotGlyph
        icon={IconCloudUpload}
        label={`${Math.floor(progress)}%`}
        motion="burst"
      />
    );
  }
  return (
    <DotGlyph
      icon={held?.mark ? MARKS[held.mark] : IconCloudUpload}
      label={held && held.count > 1 ? String(held.count) : undefined}
    />
  );
}
