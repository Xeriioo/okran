import { IconFolder } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { toast } from "@tessera/ui/components/toast";
import { formatBytes } from "@tessera/ui/lib/format";
import type { FileEntry } from "@tessera/upload";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { Panel, PanelBase, PanelHeading, PanelTop } from "@/components/panel";
import { PanelButton } from "@/components/panel-button";
import { useCapabilities } from "@/hooks/use-capabilities";
import type { PublicFileRequest } from "@/hooks/use-requests";
import { thumbnailOf } from "@/lib/thumbnail";
import { uploader } from "@/lib/uploader";
import * as m from "@/paraglide/messages";
import { DropZone } from "@/routes/_site/-components/drop-zone";
import { useFilePicker } from "@/routes/_site/-components/file-picker";
import {
  MetadataField,
  offersMetadata,
  stripsMetadata,
} from "@/routes/_site/-components/metadata-field";
import { SendingFiles } from "@/routes/_site/-components/sending-files";
import { useFileIntake } from "@/routes/_site/-components/use-file-intake";
import { useSubmit } from "@/routes/_site/-components/use-submit";

/** Asked once per browser: friends answer more than one request. */
const NAME_KEY = "tessera-sender-name";
/** Long enough to see the last file land before the page says so in words. */
const LANDING_MS = 1000;

interface Failure {
  at: number;
  reason: string;
}

/** What is asked for, in words, over the surface that takes it. Files leave as soon as they land. */
export function AnswerRequest({
  password,
  request,
}: {
  password?: string;
  request: PublicFileRequest;
}) {
  const { data: capabilities } = useCapabilities();
  const { cancel, progress, reset, start, status } = useSubmit();
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [keepMetadata, setKeepMetadata] = useState(false);
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [failure, setFailure] = useState<Failure | null>(null);
  const landed = useLanded(status === "done");

  const offered = offersMetadata(capabilities, "file");
  const open = status === "idle" && !failure;

  const send = (entries: FileEntry[]) => {
    const tooBig = entries.find(
      ({ file }) => file.size > request.max_file_bytes
    );
    if (tooBig) {
      toast.add({
        description: m.api_error_payload_too_large_limit({
          limit: formatBytes(request.max_file_bytes),
        }),
        title: tooBig.file.name,
        type: "error",
      });
      return;
    }
    const senderName = name.trim();
    localStorage.setItem(NAME_KEY, senderName);
    setFiles(entries);
    setFailure(null);
    start(
      (onProgress, signal) =>
        uploader.upload(
          { files: entries, type: "file" },
          {
            onProgress,
            request: {
              code: request.code,
              password,
              senderName: senderName || undefined,
            },
            signal,
            stripMetadata: stripsMetadata(offered, keepMetadata),
            thumbnail: thumbnailOf,
          }
        ),
      (reason, at) => setFailure({ at, reason })
    );
  };

  const picker = useFilePicker(send);
  const held = useFileIntake({
    enabled: open,
    guarded: status === "uploading",
    onFiles: send,
  });

  if (landed) {
    return <Sent files={files} onAgain={reset} request={request} />;
  }

  return (
    <div className="w-full max-w-[29rem]">
      {picker.input}
      <header
        className="flex flex-col items-center px-4 pb-6 text-center"
        data-calm-sea
      >
        <p className="text-muted-foreground text-sm">
          {m.request_from({ name: request.requester ?? "" })}
        </p>
        <h1 className="mt-1 text-balance text-2xl leading-tight tracking-tight wrap-anywhere">
          {request.title}
        </h1>
        {request.message && (
          <p className="mt-2.5 whitespace-pre-line text-pretty text-sm leading-relaxed wrap-anywhere">
            {request.message}
          </p>
        )}
      </header>
      <Panel>
        <PanelTop>
          <DropZone
            failed={failure !== null}
            held={held}
            maxBytes={request.max_file_bytes}
            onClick={() => picker.open()}
            progress={open ? null : (failure?.at ?? progress)}
          />
        </PanelTop>
        {open ? (
          <PanelBase key="who">
            <label
              className="flex items-center justify-between gap-4 text-sm"
              htmlFor="sender-name"
            >
              <span className="shrink-0">{m.request_your_name()}</span>
              {/* 16px on a phone: iOS zooms the page into anything smaller */}
              <input
                autoComplete="name"
                className="h-9 min-w-0 flex-1 rounded-lg bg-transparent px-2.5 text-right text-base outline-none transition-colors placeholder:text-muted-foreground hover:bg-tile/60 focus:bg-tile sm:text-sm"
                id="sender-name"
                maxLength={64}
                onChange={(event) => setName(event.target.value)}
                placeholder={m.request_optional()}
                value={name}
              />
            </label>
            {offered && (
              <MetadataField keep={keepMetadata} onChange={setKeepMetadata} />
            )}
          </PanelBase>
        ) : (
          <PanelBase className="py-3 sm:py-3.5" key="sending" unfold>
            <SendingFiles
              failure={failure?.reason ?? null}
              files={files}
              onCancel={cancel}
              onDiscard={() => setFailure(null)}
              onRetry={() => send(files)}
              progress={failure?.at ?? progress}
            />
          </PanelBase>
        )}
      </Panel>
      {open && (
        <div className="mt-4 flex justify-center pointer-coarse:hidden">
          <Button
            className="h-8.5 rounded-[0.8125rem] px-3 text-muted-foreground"
            onClick={() => picker.open(true)}
            type="button"
            variant="outline"
          >
            <IconFolder />
            {m.upload_button_choose_folder()}
          </Button>
        </div>
      )}
    </div>
  );
}

function Sent({
  files,
  onAgain,
  request,
}: {
  files: FileEntry[];
  onAgain: () => void;
  request: PublicFileRequest;
}) {
  const [first] = files;
  const bytes = files.reduce((sum, { file }) => sum + file.size, 0);
  const last = request.deposits_remaining === 1;
  return (
    <Panel>
      <PanelTop>
        <DropZone
          disabled
          failed={false}
          held={null}
          onClick={onAgain}
          progress={100}
        />
        <PanelHeading
          title={m.request_sent_title({ name: request.requester ?? "" })}
        >
          <p>
            {files.length > 1
              ? m.share_file_count({ count: files.length })
              : first?.file.name}
            {" · "}
            {formatBytes(bytes)}
          </p>
        </PanelHeading>
      </PanelTop>
      {!last && (
        <PanelBase>
          <PanelButton
            label={m.request_send_more()}
            onClick={onAgain}
            variant="secondary"
          />
        </PanelBase>
      )}
    </Panel>
  );
}

function useLanded(done: boolean): boolean {
  const reduced = useReducedMotion();
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (!done) {
      return;
    }
    const timer = setTimeout(() => setLanded(true), reduced ? 0 : LANDING_MS);
    return () => {
      clearTimeout(timer);
      setLanded(false);
    };
  }, [done, reduced]);
  return landed;
}
