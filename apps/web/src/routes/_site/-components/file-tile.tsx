import { DotGlyph } from "@okran/ui/components/dots/dot-glyph";
import { DotSurface } from "@okran/ui/components/dots/dot-surface";
import { cn } from "@okran/ui/lib/utils";
import {
  IconAlignLeft,
  IconCheck,
  IconClock,
  IconCode,
  IconFile,
  IconFileText,
  IconFileTypePdf,
  IconFileTypeZip,
  IconInbox,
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
import { useState } from "react";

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
  | "request"
  | "scanning"
  | "waiting";

export const MARKS: Record<TileMark, Icon> = {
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
  request: IconInbox,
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
 * Where a preview would be when there is nothing to preview: the kind of thing it
 * is, in dots on the same surface as the drop zone it was sent from. The heading
 * under it centres itself.
 *
 * Once `launched`, the dots run out of the bottom, into the download button, and
 * come back as a tick. They return to the icon when it is over.
 */
export function TileHero({
  launched = false,
  mark,
}: {
  launched?: boolean;
  mark: TileMark;
}) {
  const [departure, setDeparture] = useState({ count: 0, launched });
  if (departure.launched !== launched) {
    setDeparture({
      count: departure.count + (launched ? 1 : 0),
      launched,
    });
  }
  return (
    <>
      <DotSurface ripple={departure.count} rippleFrom="bottom" />
      <div className="flex justify-center pt-8" data-tile-hero>
        <DotGlyph
          className={cn(mark === "scanning" && "motion-safe:animate-pulse")}
          icon={launched ? IconCheck : MARKS[mark]}
          motion={launched ? "pour" : "morph"}
        />
      </div>
    </>
  );
}

export function FileHero({
  filename,
  launched,
}: {
  filename: string;
  launched?: boolean;
}) {
  return <TileHero launched={launched} mark={tileMarkOf(filename)} />;
}
