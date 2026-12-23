import { Check, Download, LoaderCircle } from "lucide-react";
import { useEffect } from "react";

import { PanelButton } from "@/components/panel-button";
import { reportMailedLink } from "@/lib/mailed-link";
import * as m from "@/paraglide/messages";

export type DownloadState =
  | "decrypting"
  | "idle"
  | "joining"
  | "preparing"
  | "started";

/**
 * Follows the download through its steps. The page cannot see a native
 * download, so the button says it started: phones hide it in a notification.
 */
export function DownloadButton({
  all = false,
  onClick,
  secondary = false,
  state,
}: {
  /** Every file in the share at once, when each can also be taken alone. */
  all?: boolean;
  onClick: () => void;
  /** Something else on the stub comes first. */
  secondary?: boolean;
  state: DownloadState;
}) {
  const started = state === "started";
  useEffect(() => {
    if (started) {
      reportMailedLink("done");
    }
  }, [started]);

  const busy = state !== "idle" && state !== "started";
  const inTab = state === "joining" || state === "decrypting";
  return (
    <>
      <PanelButton
        disabled={busy}
        icon={<StateIcon busy={busy} started={started} />}
        label={labelOf(state, all)}
        onClick={onClick}
        variant={secondary ? "outline" : "default"}
      />
      <output className="sr-only">
        {state === "idle" ? "" : labelOf(state, all)}
      </output>
      {inTab && (
        <p className="col-span-full text-muted-foreground text-sm">
          {m.share_join_keep_open()}
        </p>
      )}
    </>
  );
}

function StateIcon({ busy, started }: { busy: boolean; started: boolean }) {
  if (busy) {
    return <LoaderCircle className="animate-spin" />;
  }
  return started ? <Check /> : <Download />;
}

function labelOf(state: DownloadState, all: boolean) {
  switch (state) {
    case "decrypting": {
      return m.share_decrypting();
    }
    case "joining": {
      return m.share_joining();
    }
    case "preparing": {
      return m.share_preparing();
    }
    case "started": {
      return m.share_download_started();
    }
    default: {
      return all ? m.share_download_all() : m.share_download();
    }
  }
}
