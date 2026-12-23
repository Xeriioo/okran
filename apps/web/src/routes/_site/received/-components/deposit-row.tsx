import {
  IconAdjustmentsHorizontal,
  IconDownload,
  IconTrash,
} from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { formatBytes } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { useDownloadDeposit } from "@/hooks/use-download-deposit";
import { buildThumbnailUrl } from "@/lib/api/share";
import { expiryLabel, timeSince } from "@/lib/expiry-label";
import * as m from "@/paraglide/messages";

import { FileTile, tileMarkOf } from "../../-components/file-tile";
import {
  ShareStateLabel,
  shareMark,
  shareName,
  shareState,
} from "../../shares/-components/share-fields";
import type { Share } from "../../shares/-components/share-fields";
import { ShareLink } from "../../shares/-components/share-link";

/** Files named in a row before the rest become a count. */
const NAMED_FILES = 4;

/**
 * One delivery: who sent it, when, and the files in it. The sender leads, since
 * that and the time are what tells deliveries through one link apart.
 *
 * The row is a link (stretched with `after:`) to the share's own page, with its
 * buttons raised above it.
 */
export function DepositRow({
  onDelete,
  onManage,
  share,
  showRequest,
}: {
  onDelete: (share: Share) => void;
  onManage: (share: Share) => void;
  share: Share;
  /** Says which link it came through, where several are listed together. */
  showRequest: boolean;
}) {
  const state = shareState(share);
  const live = state === "live";
  const fresh = live && !share.last_accessed_at;
  const sender = share.sender_name ?? m.received_unnamed();
  const formatDate = useDateTimeFormatter();

  return (
    <li className="group/row relative flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-tile/40 sm:px-5">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <ShareLink
              aria-label={m.received_open_aria({ name: sender })}
              className={cn(
                "truncate text-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                fresh && "font-medium",
                !(live && share.sender_name) && "text-muted-foreground"
              )}
              share={share}
            >
              {sender}
            </ShareLink>
            {fresh && (
              <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 font-medium text-primary-foreground text-xs">
                {m.received_new()}
              </span>
            )}
          </span>
          <span className="flex flex-wrap gap-x-2.5 text-muted-foreground text-xs tabular-nums">
            <time
              dateTime={share.created_at}
              title={formatDate(share.created_at)}
            >
              {timeSince(share.created_at)}
            </time>
            {showRequest && share.request && (
              <span className="max-w-64 truncate">{share.request.title}</span>
            )}
            {live ? (
              <span>{expiryLabel(share.expires_at)}</span>
            ) : (
              <ShareStateLabel state={state} />
            )}
            {share.scanning && <span>{m.shares_status_scanning()}</span>}
          </span>
        </div>
        <DepositActions
          live={live}
          onDelete={onDelete}
          onManage={onManage}
          share={share}
        />
      </div>
      <DepositFiles live={live} share={share} />
      {share.message && (
        <p className="line-clamp-3 max-w-prose whitespace-pre-line text-muted-foreground text-sm wrap-anywhere">
          {share.message}
        </p>
      )}
    </li>
  );
}

function DepositActions({
  live,
  onDelete,
  onManage,
  share,
}: {
  live: boolean;
  onDelete: (share: Share) => void;
  onManage: (share: Share) => void;
  share: Share;
}) {
  const download = useDownloadDeposit();
  const downloadLabel =
    share.files.length > 1 ? m.share_download_all() : m.share_download();

  return (
    <span className="relative z-10 flex shrink-0 gap-1 text-muted-foreground transition-colors group-hover/row:text-foreground group-focus-within/row:text-foreground">
      {live && share.kind === "file" && (
        <Button
          aria-label={downloadLabel}
          disabled={share.scanning || download.isPending}
          onClick={() => download.mutate(share.code)}
          size="icon"
          title={downloadLabel}
          type="button"
          variant="ghost"
        >
          <IconDownload />
        </Button>
      )}
      {live && (
        <Button
          aria-label={m.shares_manage_aria({ code: share.code })}
          onClick={() => onManage(share)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <IconAdjustmentsHorizontal />
        </Button>
      )}
      <Button
        aria-label={m.shares_delete_aria({ code: share.code })}
        onClick={() => onDelete(share)}
        size="icon"
        type="button"
        variant="ghost"
      >
        <IconTrash />
      </Button>
    </span>
  );
}

function DepositFiles({ live, share }: { live: boolean; share: Share }) {
  if (share.files.length === 0) {
    return (
      <div className="flex items-center gap-3">
        <FileTile className="size-9" mark={shareMark(share)} />
        <span className="truncate text-sm">
          {shareName(share) ?? share.code}
        </span>
      </div>
    );
  }
  const more = share.files.length - NAMED_FILES;
  return (
    <div className={cn("flex flex-col gap-2", !live && "opacity-60")}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {share.files.slice(0, NAMED_FILES).map((file) => (
          <li className="flex min-w-0 items-center gap-3" key={file.position}>
            <FilePicture
              name={file.filename ?? ""}
              url={
                live && file.has_preview
                  ? buildThumbnailUrl(share.code, file.position)
                  : null
              }
            />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm" title={file.filename ?? ""}>
                {file.filename ?? share.code}
              </span>
              <span className="truncate text-muted-foreground text-xs tabular-nums">
                {file.item && `${file.item} · `}
                {formatBytes(file.size_bytes)}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <p className="text-muted-foreground text-xs tabular-nums">
          {m.received_files_more({ count: more })}
        </p>
      )}
    </div>
  );
}

/** A thumbnail when the server has one, or the kind of file it is. */
function FilePicture({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <FileTile className="size-9" mark={tileMarkOf(name)} />;
  }
  return (
    <img
      alt=""
      className="size-9 shrink-0 rounded-[0.8125rem] bg-tile object-cover"
      height={36}
      loading="lazy"
      onError={() => setFailed(true)}
      src={url}
      width={36}
    />
  );
}
