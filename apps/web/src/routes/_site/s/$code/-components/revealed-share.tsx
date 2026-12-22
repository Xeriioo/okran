import type { components } from "@tessera/api/schema";
import { formatBytes } from "@tessera/ui/lib/format";
import { languageLabel } from "@tessera/upload/languages";
import { Eye } from "lucide-react";
import { useEffect, useState } from "react";

import { DotReveal } from "@/components/dots/dot-reveal";
import { Panel, PanelTop, PanelHeading, PanelBase } from "@/components/panel";
import type { PanelWidth } from "@/components/panel";
import { PanelButton } from "@/components/panel-button";
import { useJoinedDownload } from "@/hooks/use-joined-download";
import { useShareTicket } from "@/hooks/use-share";
import { buildTransferUrl } from "@/lib/api/share";
import * as m from "@/paraglide/messages";
import { FileHero, TileHero } from "@/routes/_site/-components/file-tile";

import { CopyButton } from "./copy-button";
import { DownloadButton } from "./download-button";
import type { DownloadState } from "./download-button";
import { FileList } from "./file-list";
import { PreviewPlaceholder } from "./file-previews/preview-placeholder";
import { resolveFilePreview } from "./file-previews/registry";
import type { FilePreviewComponent } from "./file-previews/types";
import { OneTimeNotice } from "./one-time-notice";
import { ShareTerms } from "./share-terms";
import { TextPreview } from "./text-preview";
import type { TextContent } from "./use-text-content";
import { useTextContent } from "./use-text-content";

type PublicShare = components["schemas"]["PublicShareResponse"];

/** How long the button says the download started before it can be pressed again as "Download". */
const STARTED_MS = 4000;

/**
 * What the panel should render for this share. Resolved once,
 * synchronously, from metadata already on hand, so deciding whether to
 * auto-fetch a preview needs no network round trip.
 */
type PreviewPlan =
  | { type: "text" }
  | { type: "file"; Component: FilePreviewComponent }
  | { type: "none" };

/**
 * This is the last retrieval left (burn after reading, or one remaining).
 *
 * A preview needs a ticket, and a ticket spends a retrieval: auto-previewing would use
 * it up as the page opens, and a previewed image can be saved with a right click, so
 * "download once" would mean nothing. These shares wait for an explicit click.
 */
function isLastRetrieval(data: PublicShare): boolean {
  return data.uses_remaining === 1;
}

function resolvePreviewPlan(data: PublicShare): PreviewPlan {
  if (data.kind === "text") {
    return { type: "text" };
  }
  // A multi-file share downloads as an archive. Previewing its first file would
  // suggest that file is what was shared.
  if (isLastRetrieval(data) || data.files.length > 1) {
    return { type: "none" };
  }
  const filename = data.files[0]?.filename;
  const Component = filename ? resolveFilePreview(filename) : null;
  return Component ? { Component, type: "file" } : { type: "none" };
}

export function RevealedShare({
  code,
  data,
  password,
}: {
  code: string;
  data: PublicShare;
  password?: string;
}) {
  const plan = resolvePreviewPlan(data);
  const oneTime = isLastRetrieval(data);
  const { failed, onDownload, onReveal, requested, state, ticket } =
    useDownload({ code, data, password, plan });
  // One-time text fetches its ticket only on "View text", with no download button
  // before that: downloading would spend the one retrieval and show nothing.
  const textHidden = plan.type === "text" && oneTime && !requested;
  const textShown = plan.type === "text" && !textHidden;
  const text = useTextContent({
    language: data.language,
    sizeBytes: data.size_bytes,
    url:
      textShown && ticket.data
        ? buildTransferUrl(code, "raw", ticket.data.ticket)
        : undefined,
  });

  return (
    <Panel width={widthOf(data, plan, textHidden)}>
      <PanelTop>
        {textHidden && <TileHero mark="note" />}
        {data.kind !== "text" && (
          <FileFront
            code={code}
            failed={ticket.isError}
            files={data.files}
            launched={state === "started"}
            plan={plan}
            ticket={ticket.data?.ticket}
          />
        )}
        <PanelHeading title={titleOf(data)}>
          <p>{detailsOf(data)}</p>
        </PanelHeading>
        {textShown && (
          <TextPreview
            content={ticket.isError ? { status: "error" } : text}
            language={data.language}
          />
        )}
      </PanelTop>

      <PanelBase>
        {data.files.length > 1 && (
          <FileList
            files={data.files.map((file, index) => ({
              id: index,
              path: file.filename ?? "",
              sizeBytes: file.size_bytes,
            }))}
          />
        )}
        {oneTime && !textShown && (
          <OneTimeNotice>
            {textHidden ? m.share_one_time_text() : m.share_one_time_file()}
          </OneTimeNotice>
        )}
        {failed && (
          <p className="text-destructive text-sm" role="alert">
            {m.share_join_failed_title()}
          </p>
        )}
        {textHidden ? (
          <PanelButton
            icon={<Eye />}
            label={m.share_view_text()}
            onClick={onReveal}
          />
        ) : (
          <SaveButtons
            onDownload={onDownload}
            state={state}
            text={textShown && !ticket.isError ? text : undefined}
          />
        )}
        <ShareTerms
          expiresAt={data.expires_at}
          usesRemaining={data.uses_remaining}
        />
      </PanelBase>
    </Panel>
  );
}

/** Copy leads when there is text to copy, or some on its way; Download steps back beside it. */
function SaveButtons({
  onDownload,
  state,
  text,
}: {
  onDownload: () => void;
  state: DownloadState;
  text?: TextContent;
}) {
  const copyable = text?.status === "loading" || text?.status === "ready";
  return (
    <div className="grid auto-cols-fr gap-2 has-[>button~button]:grid-cols-2">
      {copyable && (
        <CopyButton text={text.status === "ready" ? text.code : null} />
      )}
      <DownloadButton onClick={onDownload} secondary={copyable} state={state} />
    </div>
  );
}

/** The ticket this share is fetched with, and what the download button does and says. */
function useDownload({
  code,
  data,
  password,
  plan,
}: {
  code: string;
  data: PublicShare;
  password?: string;
  plan: PreviewPlan;
}) {
  const [manualRequested, setManualRequested] = useState(false);
  const [started, setStarted] = useState(false);
  const ticket = useShareTicket(
    code,
    password,
    (plan.type !== "none" && !isLastRetrieval(data)) || manualRequested
  );
  const joined = useJoinedDownload(code, data);

  useEffect(() => {
    if (plan.type === "none" && manualRequested && ticket.data) {
      window.location.href = buildTransferUrl(
        code,
        "download",
        ticket.data.ticket
      );
      // oxlint-disable-next-line react/set-state-in-effect -- reports the navigation above, which has no event of its own
      setStarted(true);
    }
  }, [plan.type, manualRequested, ticket.data, code]);

  useEffect(() => {
    if (!started) {
      return;
    }
    const timer = setTimeout(() => setStarted(false), STARTED_MS);
    return () => clearTimeout(timer);
  }, [started]);

  const download = (value: string) => {
    window.location.href = buildTransferUrl(code, "download", value);
    setStarted(true);
  };

  const handleDownload = async () => {
    if (joined.available && (await joined.start())) {
      return;
    }
    if (ticket.data) {
      download(ticket.data.ticket);
      return;
    }
    setManualRequested(true);
    // After a failure the query is already enabled, so only a refetch tries again.
    if (ticket.isError) {
      const retried = await ticket.refetch();
      // With nothing to preview, the effect above starts the download
      if (retried.data && plan.type !== "none") {
        download(retried.data.ticket);
      }
    }
  };

  return {
    failed: manualRequested && ticket.isError && !ticket.isFetching,
    onDownload: handleDownload,
    onReveal: () => setManualRequested(true),
    requested: manualRequested,
    state: downloadState(ticket.isFetching, joined.joining, started),
    ticket,
  };
}

/** What is above the name: a file's preview, or an icon when there is none. */
function FileFront({
  code,
  failed,
  files,
  launched,
  plan,
  ticket,
}: {
  code: string;
  failed: boolean;
  files: PublicShare["files"];
  /** The download just started. */
  launched: boolean;
  plan: PreviewPlan;
  ticket?: string;
}) {
  const [file] = files;
  if (!file) {
    return null;
  }
  if (files.length > 1) {
    return <TileHero launched={launched} mark="archive" />;
  }
  const filename = file.filename ?? "";
  if (plan.type !== "file" || failed) {
    return <FileHero filename={filename} launched={launched} />;
  }
  return ticket ? (
    <DotReveal launched={launched}>
      <plan.Component
        filename={filename}
        url={buildTransferUrl(code, "download", ticket)}
      />
    </DotReveal>
  ) : (
    <PreviewPlaceholder />
  );
}

function widthOf(
  data: PublicShare,
  plan: PreviewPlan,
  textHidden: boolean
): PanelWidth {
  if (plan.type === "text" && !textHidden) {
    return "text";
  }
  return plan.type === "file" || data.files.length > 1 ? "media" : "narrow";
}

function downloadState(
  preparing: boolean,
  joining: boolean,
  started: boolean
): DownloadState {
  if (joining) {
    return "joining";
  }
  if (preparing) {
    return "preparing";
  }
  return started ? "started" : "idle";
}

/**
 * With no title or file name (most pasted code), build a name from the language,
 * which says more than "Untitled share". Several files go by their number: the
 * first one's name would suggest it is the only one.
 */
function titleOf(data: PublicShare): string {
  if (!data.title && data.files.length > 1) {
    return m.share_file_count({ count: data.files.length });
  }
  const named = data.title || data.files[0]?.filename;
  if (named) {
    return named;
  }
  if (data.kind !== "text") {
    return m.share_untitled();
  }
  const language = codeLanguage(data);
  return language
    ? m.share_untitled_code({ language })
    : m.share_untitled_text();
}

/** What the title leaves out: how many files, which one, what language, how big. */
function detailsOf(data: PublicShare): string {
  const [first] = data.files;
  const parts: (string | null | undefined)[] = [];
  if (data.title) {
    parts.push(
      data.files.length > 1
        ? m.share_file_count({ count: data.files.length })
        : (first?.filename ?? codeLanguage(data))
    );
  }
  if (typeof data.size_bytes === "number") {
    parts.push(formatBytes(data.size_bytes));
  }
  return parts.filter(Boolean).join(" · ");
}

function codeLanguage(data: PublicShare): string | null {
  return data.language && data.language !== "plaintext"
    ? languageLabel(data.language)
    : null;
}
