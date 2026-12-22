import { cn } from "@tessera/ui/lib/utils";
import { motion } from "motion/react";

import { EASE_OUT } from "@/lib/motion";

import { extensionOf, fileKindOf } from "./file-kind";
import type { FileKind } from "./file-kind";

/** What a sheet can carry: a kind of file, or the reason there is none to show. */
export type SheetMark =
  | FileKind
  | "key"
  | "link"
  | "locked"
  | "missing"
  | "note"
  | "scanning"
  | "waiting";

const PAGE =
  "M14 3 H60 L85 28 V107 A10 10 0 0 1 75 117 H14 A10 10 0 0 1 4 107 V13 A10 10 0 0 1 14 3 Z";
const FOLD = "M60 3 V20 A8 8 0 0 0 68 28 H85 Z";

/**
 * A sheet of paper with a folded corner and a mark for what is on it. One
 * drawing at every size, all in the theme's own ink, so a list of mixed files
 * stays calm.
 */
export function FileSheet({
  className,
  label,
  mark,
}: {
  className?: string;
  /** The extension, printed under the mark. Leave out at list size, where it cannot be read. */
  label?: string;
  mark: SheetMark;
}) {
  const missing = mark === "missing";
  return (
    <svg
      aria-hidden="true"
      className={cn("shrink-0 overflow-visible", className)}
      fill="none"
      viewBox="0 0 89 120"
    >
      <path
        className={cn(
          "stroke-foreground/20",
          missing ? "fill-transparent" : "fill-card dark:fill-muted"
        )}
        d={PAGE}
        strokeDasharray={missing ? "5 5" : undefined}
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
      {!missing && (
        <path
          className="fill-muted stroke-foreground/20 dark:fill-card"
          d={FOLD}
          strokeLinejoin="round"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {/* An opaque mix, since strokes that cross would show darker with an alpha colour */}
      <g
        className="text-[color-mix(in_oklab,var(--foreground)_55%,var(--card))]"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="4"
      >
        {MARKS[mark]}
      </g>
      {label && (
        <text
          className="fill-foreground font-semibold"
          fontSize="13"
          letterSpacing="0.4"
          x="15"
          y="91"
        >
          {label.toUpperCase()}
        </text>
      )}
    </svg>
  );
}

const MARKS: Record<SheetMark, React.ReactNode> = {
  archive: (
    <path d="M40 8 H46 M46 18 H52 M40 28 H46 M46 38 H52 M41 50 H51 V64 A5 5 0 0 1 41 64 Z" />
  ),
  audio: <path d="M20 57 V65 M32 47 V75 M44 53 V69 M56 41 V81 M68 55 V67" />,
  code: <path d="M34 48 L20 61 L34 74 M55 48 L69 61 L55 74" />,
  document: <path d="M18 44 H70 M18 57 H70 M18 70 H48" />,
  image: (
    <>
      <circle cx="29" cy="44" r="6" />
      <path d="M17 78 L38 57 L50 69 L57 62 L72 78" />
    </>
  ),
  key: (
    <>
      <circle cx="33" cy="70" r="11" />
      <path d="M41 62 L62 41 M54 49 L62 57" />
    </>
  ),
  link: <path d="M29 77 L60 46 M36 46 H60 V70" />,
  locked: (
    <>
      <rect height="26" rx="5" width="36" x="26" y="55" />
      <path d="M33 55 V47 A11 11 0 0 1 55 47 V55 M44 66 V70" />
    </>
  ),
  missing: <path d="M34 50 L54 70 M54 50 L34 70" />,
  note: <path d="M18 44 H64 M18 57 H70 M18 70 H56 M18 83 H36" />,
  other: <path d="M18 57 H70 M18 70 H48" />,
  scanning: (
    <>
      <path d="M18 44 H70 M18 57 H70 M18 70 H48" opacity="0.5" />
      <motion.path
        animate={{ y: [-26, 34] }}
        className="text-primary"
        d="M12 60 H77"
        stroke="currentColor"
        strokeWidth="3"
        transition={{
          duration: 1.4,
          ease: "easeInOut",
          repeat: Number.POSITIVE_INFINITY,
          repeatType: "reverse",
        }}
      />
    </>
  ),
  table: <path d="M18 42 H70 V80 H18 Z M18 55 H70 M18 68 H70 M36 42 V80" />,
  video: <path d="M34 40 L59 55 L34 70 Z" />,
  waiting: (
    <>
      <circle cx="44" cy="62" r="19" />
      <path d="M44 52 V62 L51 67" />
    </>
  ),
};

/**
 * Where a preview would be when there is nothing to preview: the sheet itself,
 * slid part of the way out of the ticket.
 */
export function SheetHero({
  label,
  mark,
}: {
  label?: string;
  mark: SheetMark;
}) {
  return (
    <div className="relative flex h-44 justify-center overflow-hidden border-b bg-muted/60 dark:bg-background/40">
      <motion.div
        animate={{ y: 0 }}
        className="pt-8"
        initial={{ y: 40 }}
        transition={{ delay: 0.05, duration: 0.7, ease: EASE_OUT }}
      >
        <FileSheet className="w-32" label={label} mark={mark} />
      </motion.div>
    </div>
  );
}

export function FileHero({ filename }: { filename: string }) {
  return (
    <SheetHero label={extensionOf(filename)} mark={fileKindOf(filename)} />
  );
}
