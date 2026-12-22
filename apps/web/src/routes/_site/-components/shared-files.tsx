import { formatBytes } from "@tessera/ui/lib/format";

import * as m from "@/paraglide/messages";

import { FileTile, tileMarkOf } from "./file-tile";

/** Names past this many collapse into "and N more". */
const LISTED = 4;

/**
 * Files handed over by the system share sheet, waiting for a click.
 *
 * Picking files here sends them at once, since the picker was the
 * decision. A share from another app is not: it may be the wrong file, and the
 * encryption below them should be set first.
 */
export function SharedFiles({ files }: { files: File[] }) {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const hidden = files.length - LISTED;

  return (
    <div className="flex flex-col gap-2 px-5 py-4">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">
          {m.upload_shared_files_title({ count: files.length })}
        </span>
        <span className="text-muted-foreground text-sm tabular-nums">
          {formatBytes(total)}
        </span>
      </div>
      <ul className="flex flex-col">
        {files.slice(0, LISTED).map((file, index) => (
          <li
            className="flex min-w-0 items-center gap-3.5 py-2.5 text-[0.9375rem]"
            // Two shared files can have the same name
            // oxlint-disable-next-line react/no-array-index-key
            key={`${index}-${file.name}`}
          >
            <FileTile mark={tileMarkOf(file.name)} />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
              {formatBytes(file.size)}
            </span>
          </li>
        ))}
        {hidden > 0 && (
          <li className="py-2 text-muted-foreground text-xs">
            {m.upload_shared_files_more({ count: hidden })}
          </li>
        )}
      </ul>
    </div>
  );
}
