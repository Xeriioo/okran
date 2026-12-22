import {
  IconAlignLeft,
  IconClock,
  IconCode,
  IconFile,
  IconFileText,
  IconFileTypePdf,
  IconFileTypeZip,
  IconKey,
  IconLink,
  IconLock,
  IconPhoto,
  IconShieldSearch,
  IconTable,
  IconUnlink,
  IconVideo,
  IconWaveSine,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import { cn } from "@tessera/ui/lib/utils";

import { extensionOf, fileKindOf } from "./file-kind";
import type { FileKind } from "./file-kind";

/** What a tile can show: a kind of file, or the reason there is none to show. */
export type TileMark =
  | FileKind
  | "key"
  | "link"
  | "locked"
  | "missing"
  | "note"
  | "pdf"
  | "scanning"
  | "waiting";

const MARKS: Record<TileMark, Icon> = {
  archive: IconFileTypeZip,
  audio: IconWaveSine,
  code: IconCode,
  document: IconFileText,
  image: IconPhoto,
  key: IconKey,
  link: IconLink,
  locked: IconLock,
  missing: IconUnlink,
  note: IconAlignLeft,
  other: IconFile,
  pdf: IconFileTypePdf,
  scanning: IconShieldSearch,
  table: IconTable,
  video: IconVideo,
  waiting: IconClock,
};

export function tileMarkOf(filename: string): TileMark {
  return extensionOf(filename).toLowerCase() === "pdf"
    ? "pdf"
    : fileKindOf(filename);
}

/** A kind of file as an icon in a rounded square, red when something went wrong with it. */
export function FileTile({
  className,
  failed = false,
  mark,
}: {
  className?: string;
  failed?: boolean;
  mark: TileMark;
}) {
  const Mark = MARKS[mark];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-[0.8125rem] transition-colors",
        failed
          ? "bg-destructive/12 text-destructive"
          : "bg-tile text-muted-foreground",
        className
      )}
    >
      <Mark className="size-5" stroke={1.6} />
    </span>
  );
}

/**
 * Where a preview would be when there is nothing to preview. The heading under
 * it centres itself, like the drop zone the file was sent from.
 */
export function TileHero({ mark }: { mark: TileMark }) {
  return (
    <div className="flex justify-center pt-10" data-tile-hero>
      <FileTile
        className={cn(
          "size-12 rounded-[1rem] text-foreground [&_svg]:size-5.5",
          mark === "scanning" && "[&_svg]:animate-pulse"
        )}
        mark={mark}
      />
    </div>
  );
}

export function FileHero({ filename }: { filename: string }) {
  return <TileHero mark={tileMarkOf(filename)} />;
}
