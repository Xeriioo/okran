import {
  IconFile,
  IconFileCode,
  IconFiles,
  IconFileText,
  IconFileTypePdf,
  IconFileZip,
  IconLink,
  IconMusic,
  IconPhoto,
  IconVideo,
} from "@tabler/icons-react";
import { createElement } from "react";

import { IconTile } from "@/components/admin/icon-tile";
import type { AdminShare } from "@/lib/admin/admin-shares";

type TileIcon = typeof IconFile;

/** Only the types whose icon is recognised at this size; the rest is a plain sheet. */
const ICON_BY_EXTENSION = new Map<string, TileIcon>(
  (
    [
      [IconPhoto, "avif gif heic heif jpeg jpg png raw svg tiff webp"],
      [IconVideo, "avi m4v mkv mov mp4 webm"],
      [IconMusic, "aac aiff flac m4a mp3 ogg opus wav"],
      [IconFileZip, "7z bz2 gz rar tar tgz xz zip zst"],
      [IconFileTypePdf, "pdf"],
      [IconFileText, "csv doc docx md odt pages rtf txt"],
      [IconFileCode, "c css go html java js json py rs sh ts tsx xml yaml yml"],
    ] as const
  ).flatMap(([icon, extensions]) =>
    extensions.split(" ").map((extension) => [extension, icon] as const)
  )
);

function shareIcon(share: AdminShare): TileIcon {
  if (share.kind === "link") {
    return IconLink;
  }
  if (share.kind === "text") {
    return IconFileText;
  }
  if (share.file_count > 1) {
    return IconFiles;
  }
  const extension = share.filename?.split(".").at(-1)?.toLowerCase() ?? "";
  return ICON_BY_EXTENSION.get(extension) ?? IconFile;
}

/** What a share holds, as the tile that leads its row. */
export function ShareTile({ share }: { share: AdminShare }) {
  return (
    <IconTile
      alert={share.status === "disabled"}
      className="size-7 rounded-md [&_svg]:size-4"
    >
      {createElement(shareIcon(share))}
    </IconTile>
  );
}
