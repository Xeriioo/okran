import { Link } from "@tanstack/react-router";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import { Skeleton } from "@tessera/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@tessera/ui/components/tabs";
import type { FileEntry } from "@tessera/upload";
import { MotionConfig } from "motion/react";
import { Suspense, lazy, useRef, useState } from "react";

import { StubButton } from "@/components/stub-button";
import { Ticket, TicketBody, TicketStub } from "@/components/ticket";
import { useCapabilities } from "@/hooks/use-capabilities";
import type { SharedDraft } from "@/lib/pwa/shared-payload";
import { uploader } from "@/lib/uploader";
import * as m from "@/paraglide/messages";

import type { EncryptionState } from "./encryption-field";
import {
  EncryptionField,
  NO_ENCRYPTION,
  encryptionChoice,
} from "./encryption-field";
import {
  DropZone,
  entriesFromDataTransfer,
  useFilePicker,
} from "./file-picker";
import { LinkUploadForm } from "./link-upload-form";
import {
  MetadataField,
  offersMetadata,
  stripsMetadata,
} from "./metadata-field";
import { RecentShares } from "./recent-shares";
import { SendingFiles } from "./sending-files";
import { SharedFiles } from "./shared-files";
import { UploadProgress } from "./upload-progress";
import { UploadResult } from "./upload-result";
import { useSubmit } from "./use-submit";

// The code tab carries CodeMirror (~200KB gzip), but the home page opens on
// "files" and most people never switch, so it is a separate chunk fetched on
// hover or focus of the tab label, usually done before the click.
const loadCodeUploadForm = () => import("./code-upload-form");

const CodeUploadForm = lazy(async () => {
  const { CodeUploadForm: component } = await loadCodeUploadForm();
  return { default: component };
});

const CODE_FORM = "upload-code";
const LINK_FORM = "upload-link";

interface CodePayload {
  content: string;
  language: string;
  title?: string;
}

interface UploadPanelProps {
  /** What the system share sheet sent, to prefill the matching tab with. */
  shared?: SharedDraft | null;
  /** The shared files were uploaded or discarded. */
  onSharedDone?: () => void;
}

export function UploadPanel({ shared, onSharedDone }: UploadPanelProps) {
  const { cancel, progress, reset, result, start, status } = useSubmit();
  const capabilities = useCapabilities();
  const [tab, setTab] = useState("file");
  const [encryption, setEncryption] = useState<EncryptionState>(NO_ENCRYPTION);
  const [showEncryptionError, setShowEncryptionError] = useState(false);
  const [keepMetadata, setKeepMetadata] = useState(false);
  /** The files on their way, kept after a failure so they can be sent again. */
  const [sending, setSending] = useState<FileEntry[]>([]);
  const [failure, setFailure] = useState<Failure | null>(null);
  // Remounts the tabs on each share, so the link and code prefill applies
  // even when the previous share went to the same tab.
  const [sharedKey, setSharedKey] = useState(0);
  // Adjusted during render, not in an effect: the tab must already be right on
  // the render that shows the prefilled form.
  const [seenShared, setSeenShared] = useState(shared);
  if (shared !== seenShared) {
    setSeenShared(shared);
    if (shared) {
      setTab(shared.kind);
      setSharedKey((key) => key + 1);
    }
  }
  const idle = status === "idle";
  const mustSignIn = useMustSignIn();
  // A link share is a URL the server must read to redirect, so it is never sealed
  const offerEncryption =
    capabilities.data?.encryption === true && tab !== "link";
  const offerMetadata = offersMetadata(capabilities.data, tab);

  /**
   * The sealing to upload with, or `null` (with the error shown) when the
   * password is too short and nothing should be sent.
   */
  const sealing = () => {
    if (!offerEncryption) {
      return;
    }
    const choice = encryptionChoice(encryption);
    if (choice === null) {
      setShowEncryptionError(true);
    }
    return choice;
  };

  const handleSelectFiles = (files: FileEntry[]) => {
    const choice = sealing();
    if (choice === null) {
      return;
    }
    setSending(files);
    setFailure(null);
    start(
      (onProgress, signal) =>
        uploader.upload(
          { files, type: "file" },
          {
            encryption: choice,
            onProgress,
            signal,
            stripMetadata: stripsMetadata(offerMetadata, keepMetadata),
          }
        ),
      (reason, at) => setFailure({ at, reason })
    );
  };

  const handleSubmitCode = (payload: CodePayload) => {
    const choice = sealing();
    if (choice === null) {
      return;
    }
    start((onProgress) =>
      uploader.upload(
        {
          content: payload.content,
          language: payload.language,
          title: payload.title,
          type: "paste",
        },
        { encryption: choice, onProgress }
      )
    );
  };

  const handleSubmitLink = (payload: { url: string }) => {
    start((onProgress) =>
      uploader.upload({ type: "link", url: payload.url }, { onProgress })
    );
  };

  /** The files on the ticket: on their way, or stopped by a failure. */
  const held = tab === "file" && (!idle || failure) ? sending : [];
  /** Whether the options still matter: a retry sends the files as they were chosen. */
  const editable = idle && !mustSignIn && held.length === 0;
  const picker = useFilePicker(handleSelectFiles);
  const sharedFiles = shared?.kind === "file" ? shared.files : null;
  const drop = useFileDrop(
    idle && !mustSignIn && tab === "file" && !sharedFiles,
    handleSelectFiles
  );

  if (result) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="m-auto w-full max-w-md">
          <UploadResult
            onReset={() => {
              if (sharedFiles) {
                onSharedDone?.();
              }
              reset();
            }}
            result={result}
          />
        </div>
      </MotionConfig>
    );
  }

  const renderAction = () => {
    if (!idle) {
      // Files show their own progress above, which leaves the stub for the way out
      return tab === "file" ? (
        <StubButton
          label={m.common_cancel()}
          onClick={cancel}
          variant="outline"
        />
      ) : (
        <UploadProgress progress={progress} />
      );
    }
    if (mustSignIn) {
      return (
        <StubButton
          label={m.upload_sign_in()}
          nativeButton={false}
          render={<Link to="/login" />}
          type={undefined}
        />
      );
    }
    if (tab === "code") {
      return (
        <StubButton
          form={CODE_FORM}
          label={m.upload_send_snippet()}
          type="submit"
        />
      );
    }
    if (tab === "link") {
      return (
        <StubButton
          form={LINK_FORM}
          label={m.upload_shorten_link()}
          type="submit"
        />
      );
    }
    if (failure) {
      return (
        <div className="flex flex-col gap-1.5">
          <StubButton
            label={m.upload_retry()}
            onClick={() => handleSelectFiles(sending)}
          />
          <Button
            className="h-10 text-muted-foreground"
            onClick={() => setFailure(null)}
            type="button"
            variant="ghost"
          >
            {m.upload_shared_files_discard()}
          </Button>
        </div>
      );
    }
    if (sharedFiles) {
      return (
        <div className="flex flex-col gap-1.5">
          <StubButton
            label={m.upload_shared_files_upload()}
            onClick={() =>
              handleSelectFiles(
                sharedFiles.map((file) => ({ file, path: file.name }))
              )
            }
          />
          <Button
            className="h-10 text-muted-foreground"
            onClick={() => onSharedDone?.()}
            type="button"
            variant="ghost"
          >
            {m.upload_shared_files_discard()}
          </Button>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-1.5">
        <StubButton
          label={m.upload_choose_files()}
          onClick={() => picker.open()}
        />
        <Button
          className="h-10 text-muted-foreground"
          onClick={() => picker.open(true)}
          type="button"
          variant="ghost"
        >
          {m.upload_button_choose_folder()}
        </Button>
      </div>
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="m-auto w-full max-w-md" {...drop.props}>
        {picker.input}
        <Ticket>
          <TicketBody>
            <div className="flex flex-col gap-4 p-5 sm:p-6">
              <h1 className="font-semibold text-xl tracking-tight">
                {m.upload_share_something()}
              </h1>
              <UploadTabs
                busy={!idle}
                disabled={mustSignIn}
                dragging={drop.dragging}
                failure={failure}
                files={held}
                key={sharedKey}
                maxBytes={capabilities.data?.max_upload_bytes}
                onPickFiles={() => picker.open()}
                onSubmitCode={handleSubmitCode}
                onSubmitLink={handleSubmitLink}
                onTabChange={setTab}
                progress={failure?.at ?? progress}
                shared={shared}
                tab={tab}
              />
            </div>
          </TicketBody>
          <TicketStub>
            {editable && offerMetadata && (
              <MetadataField keep={keepMetadata} onChange={setKeepMetadata} />
            )}
            {editable && offerEncryption && (
              <EncryptionField
                onChange={(next) => {
                  setEncryption(next);
                  setShowEncryptionError(false);
                }}
                showError={showEncryptionError}
                state={encryption}
              />
            )}
            {renderAction()}
          </TicketStub>
        </Ticket>
        <RecentShares />
      </div>
    </MotionConfig>
  );
}

interface Failure {
  /** The overall percentage reached, which tells the file it stopped on. */
  at: number;
  reason: string;
}

interface UploadTabsProps {
  /** Something is being sent: still readable, no longer editable. */
  busy: boolean;
  disabled: boolean;
  dragging: boolean;
  failure: Failure | null;
  files: FileEntry[];
  maxBytes?: number;
  onPickFiles: () => void;
  onSubmitCode: (payload: CodePayload) => void;
  onSubmitLink: (payload: { url: string }) => void;
  onTabChange: (tab: string) => void;
  progress: number;
  shared?: SharedDraft | null;
  tab: string;
}

/** The three things one can share, and the field for each. */
function UploadTabs({
  busy,
  disabled,
  dragging,
  failure,
  files,
  maxBytes,
  onPickFiles,
  onSubmitCode,
  onSubmitLink,
  onTabChange,
  progress,
  shared,
  tab,
}: UploadTabsProps) {
  return (
    <Tabs
      className="gap-4"
      onValueChange={(value) => onTabChange(String(value))}
      value={tab}
    >
      <TabsList className="w-full group-data-horizontal/tabs:h-10" inert={busy}>
        <TabsTrigger value="file">{m.upload_tab_file()}</TabsTrigger>
        <TabsTrigger
          onFocus={loadCodeUploadForm}
          onPointerEnter={loadCodeUploadForm}
          value="code"
        >
          {m.upload_tab_code()}
        </TabsTrigger>
        <TabsTrigger value="link">{m.upload_tab_link()}</TabsTrigger>
      </TabsList>

      <TabsContent value="file">
        {shared?.kind === "file" && files.length === 0 ? (
          <SharedFiles files={shared.files} />
        ) : (
          <>
            <DropZone
              disabled={disabled}
              dragging={dragging}
              files={files}
              maxBytes={maxBytes}
              onClick={onPickFiles}
            />
            {files.length > 0 && (
              <SendingFiles
                failure={failure?.reason ?? null}
                files={files}
                progress={progress}
              />
            )}
          </>
        )}
      </TabsContent>
      <TabsContent className="min-w-0" inert={busy} value="code">
        <Suspense fallback={<CodeUploadFormSkeleton />}>
          <CodeUploadForm
            id={CODE_FORM}
            initialContent={
              shared?.kind === "code" ? shared.content : undefined
            }
            initialTitle={shared?.kind === "code" ? shared.title : undefined}
            onSubmit={onSubmitCode}
          />
        </Suspense>
      </TabsContent>
      <TabsContent inert={busy} value="link">
        <LinkUploadForm
          id={LINK_FORM}
          initialUrl={shared?.kind === "link" ? shared.url : undefined}
          onSubmit={onSubmitLink}
        />
      </TabsContent>
    </Tabs>
  );
}

/** The server would refuse the upload, so say so before anything is picked. */
function useMustSignIn(): boolean {
  const capabilities = useCapabilities();
  const session = useSession();
  return (
    capabilities.data?.anonymous_upload === false &&
    !session.isPending &&
    !session.data
  );
}

/** Lets the whole ticket take a drop, not only the drawing on it. */
function useFileDrop(
  enabled: boolean,
  onDropFiles: (entries: FileEntry[]) => void
) {
  const [dragging, setDragging] = useState(false);
  // Enter and leave fire for every child crossed, so count them
  const depth = useRef(0);

  const stop = () => {
    depth.current = 0;
    setDragging(false);
  };

  const props = {
    onDragEnter: () => {
      depth.current += 1;
      setDragging(true);
    },
    onDragLeave: () => {
      depth.current -= 1;
      if (depth.current <= 0) {
        stop();
      }
    },
    // Without this the browser opens the file instead of dropping it
    onDragOver: (event: React.DragEvent) => event.preventDefault(),
    onDrop: async (event: React.DragEvent) => {
      event.preventDefault();
      stop();
      const entries = await entriesFromDataTransfer(event.dataTransfer);
      if (entries.length > 0) {
        onDropFiles(entries);
      }
    },
  };

  return { dragging: enabled && dragging, props: enabled ? props : {} };
}

/** Same height as CodeUploadForm, so the ticket does not jump when it loads. */
function CodeUploadFormSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-7 items-center justify-between">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-7 w-32" />
      </div>
      <Skeleton className="h-[300px] w-full" />
    </div>
  );
}
