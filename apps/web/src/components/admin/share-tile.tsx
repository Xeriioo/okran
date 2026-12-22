import type { AdminShare } from "@/lib/admin/admin-shares";
import { FileTile, tileMarkOf } from "@/routes/_site/-components/file-tile";
import type { TileMark } from "@/routes/_site/-components/file-tile";

/** What a share holds, as the tile that leads its row. */
export function ShareTile({
  share,
  className,
}: {
  share: AdminShare;
  className?: string;
}) {
  return (
    <FileTile
      className={className}
      failed={share.status === "disabled"}
      mark={shareMark(share)}
    />
  );
}

function shareMark(share: AdminShare): TileMark {
  if (share.kind === "link") {
    return "link";
  }
  if (share.kind === "text") {
    return "note";
  }
  return share.file_count > 1 ? "archive" : tileMarkOf(share.filename ?? "");
}
