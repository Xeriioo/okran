import { DitherBar } from "@okran/ui/components/dots/dither-bar";
import { DotGlyph } from "@okran/ui/components/dots/dot-glyph";
import { DotSurface } from "@okran/ui/components/dots/dot-surface";
import { formatBytes } from "@okran/ui/lib/format";
import { IconCheck, IconCloudUpload } from "@tabler/icons-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const SEND_MS = 2600;
const LIFE_SECONDS = 12;
/** Crockford's alphabet, as the server uses: no letter that reads as a digit. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

interface Picked {
  count: number;
  name: string;
  size: number;
}

type Stage =
  | { is: "empty"; again: boolean }
  | { is: "sending"; picked: Picked; percent: number }
  | { is: "ready"; code: string; left: number; picked: Picked };

function newCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (byte) => LETTERS[byte % LETTERS.length]
  ).join("");
}

/**
 * The app's own panel, with nothing behind it: a file dropped here is never
 * read, and the share it turns into lives for a few seconds.
 */
export function TryPanel() {
  const [stage, setStage] = useState<Stage>({ again: false, is: "empty" });
  const [held, setHeld] = useState(false);
  const [drops, setDrops] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion() ?? false;

  const take = (files: FileList | null) => {
    const [first] = files ?? [];
    if (!(first && files) || stage.is !== "empty") {
      return;
    }
    const size = [...files].reduce((sum, file) => sum + file.size, 0);
    const name = files.length > 1 ? `${files.length} files` : first.name;
    setDrops((count) => count + 1);
    setStage({
      is: "sending",
      percent: 0,
      picked: { count: files.length, name, size },
    });
  };

  const { is } = stage;
  useEffect(() => {
    if (is === "sending") {
      const start = performance.now();
      const timer = setInterval(() => {
        const at = Math.min(1, (performance.now() - start) / SEND_MS);
        // Uneven, the way a connection is
        const percent = Math.min(100, (at + Math.sin(at * 9) * 0.035) * 100);
        setStage((now) => {
          if (now.is !== "sending") {
            return now;
          }
          return at < 1
            ? { ...now, percent: Math.max(now.percent, percent) }
            : {
                code: newCode(),
                is: "ready",
                left: LIFE_SECONDS,
                picked: now.picked,
              };
        });
      }, 90);
      return () => clearInterval(timer);
    }
    if (is === "ready") {
      const timer = setInterval(() => {
        setStage((now) => {
          if (now.is !== "ready") {
            return now;
          }
          return now.left > 1
            ? { ...now, left: now.left - 1 }
            : { again: true, is: "empty" };
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [is]);

  let level = 0;
  if (stage.is === "sending") {
    level = stage.percent / 100;
  } else if (stage.is === "ready") {
    level = stage.left / LIFE_SECONDS;
  }

  return (
    <div className="relative w-full">
      <div className="relative z-10 overflow-hidden rounded-2xl border border-raised-border bg-raised">
        <button
          className="group relative flex h-[17.875rem] w-full cursor-pointer flex-col items-center justify-center rounded-[0.9375rem] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-default"
          disabled={stage.is !== "empty"}
          onClick={() => input.current?.click()}
          onDragLeave={() => setHeld(false)}
          onDragOver={(event) => {
            event.preventDefault();
            setHeld(true);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setHeld(false);
            take(event.dataTransfer.files);
          }}
          type="button"
        >
          <DotSurface dragging={held} level={level} ripple={drops} />
          <motion.span
            animate={{ scale: held ? 0.97 : 1 }}
            className="relative -top-1 flex flex-col items-center px-6"
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <Mark stage={stage} />
            <Words stage={stage} />
          </motion.span>
        </button>
      </div>
      <input
        aria-label="Choose files"
        className="hidden"
        multiple
        onChange={(event) => {
          take(event.target.files);
          event.target.value = "";
        }}
        ref={input}
        type="file"
      />
      <AnimatePresence initial={false}>
        {stage.is !== "empty" && (
          <motion.div
            animate={{ height: "auto" }}
            className="absolute inset-x-0 top-full -mt-4 overflow-hidden rounded-b-2xl border border-t-0 bg-panel pt-4"
            exit={{ height: 0 }}
            initial={{ height: 0 }}
            transition={{ duration: reduced ? 0 : 0.5, ease: EASE_OUT }}
          >
            <div className="flex h-24 flex-col justify-center px-5">
              {stage.is === "sending" ? (
                <Sending stage={stage} />
              ) : (
                <Ready stage={stage} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Mark({ stage }: { stage: Stage }) {
  if (stage.is === "ready") {
    return <DotGlyph icon={IconCheck} tone="success" />;
  }
  if (stage.is === "sending") {
    return (
      <DotGlyph
        icon={IconCloudUpload}
        label={`${Math.floor(stage.percent)}%`}
        motion="burst"
      />
    );
  }
  return <DotGlyph icon={IconCloudUpload} motion="pour" />;
}

function Words({ stage }: { stage: Stage }) {
  if (stage.is !== "empty") {
    return (
      <span className="mt-2 max-w-80 truncate text-base">
        {stage.picked.name}
      </span>
    );
  }
  return (
    <>
      <span className="mt-2 text-base">
        {stage.again ? "It's gone. Drop another or " : "Drop files here or "}
        <span className="underline decoration-muted-foreground/60 underline-offset-4 transition-colors group-hover:decoration-foreground">
          browse
        </span>
      </span>
      <span className="mt-1 text-muted-foreground text-sm">
        They stay on your device
      </span>
    </>
  );
}

function Sending({ stage }: { stage: Extract<Stage, { is: "sending" }> }) {
  const { percent, picked } = stage;
  return (
    <>
      <p className="flex justify-between text-sm tabular-nums">
        <span>Sending</span>
        <span className="text-muted-foreground">
          {formatBytes((picked.size * percent) / 100)} of{" "}
          {formatBytes(picked.size)}
        </span>
      </p>
      <DitherBar fraction={percent / 100} live name="Sending" />
    </>
  );
}

function Ready({ stage }: { stage: Extract<Stage, { is: "ready" }> }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="font-mono text-2xl tracking-tight">
        {stage.code.slice(0, 4)} {stage.code.slice(4)}
      </p>
      <p
        aria-live="off"
        className="text-right text-muted-foreground text-sm tabular-nums"
      >
        Deletes itself in
        <br />
        <span className="text-foreground">{stage.left} s</span>
      </p>
    </div>
  );
}
