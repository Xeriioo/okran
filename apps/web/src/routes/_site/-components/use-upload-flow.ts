import { useSession } from "@tessera/auth/hooks";
import type { FileEntry } from "@tessera/upload";
import { useState } from "react";

import { useCapabilities } from "@/hooks/use-capabilities";
import type { SharedDraft } from "@/lib/pwa/shared-payload";
import { thumbnailOf } from "@/lib/thumbnail";
import { uploader } from "@/lib/uploader";

import { NO_ENCRYPTION, encryptionChoice } from "./encryption-field";
import type { EncryptionState } from "./encryption-field";
import { offersMetadata, stripsMetadata } from "./metadata-field";
import { useSubmit } from "./use-submit";

export interface CodePayload {
  content: string;
  language: string;
  title?: string;
}

export interface UploadFailure {
  /** The overall percentage reached, which tells the file it stopped on. */
  at: number;
  reason: string;
}

export type UploadFlow = ReturnType<typeof useUploadFlow>;

/** What is being shared, how, and where sending it stands. */
export function useUploadFlow(
  shared?: SharedDraft | null,
  initialTab?: "file" | "request"
) {
  const { cancel, progress, reset, result, start, status } = useSubmit();
  const capabilities = useCapabilities();
  const mustSignIn = useMustSignIn();
  const { sharedKey, setTab, tab } = useSharedTab(shared, initialTab);
  const [encryption, setEncryption] = useState<EncryptionState>(NO_ENCRYPTION);
  const [showEncryptionError, setShowEncryptionError] = useState(false);
  const [keepMetadata, setKeepMetadata] = useState(false);
  /** The files on their way, kept after a failure so they can be sent again. */
  const [sending, setSending] = useState<FileEntry[]>([]);
  const [failure, setFailure] = useState<UploadFailure | null>(null);

  const busy = status !== "idle";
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

  const sendFiles = (files: FileEntry[]) => {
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
            thumbnail: thumbnailOf,
          }
        ),
      (reason, at) => setFailure({ at, reason })
    );
  };

  const sendCode = (payload: CodePayload) => {
    const choice = sealing();
    if (choice === null) {
      return;
    }
    start((onProgress) =>
      uploader.upload(
        { ...payload, type: "paste" },
        { encryption: choice, onProgress }
      )
    );
  };

  const sendLink = ({ url }: { url: string }) => {
    start((onProgress) =>
      uploader.upload({ type: "link", url }, { onProgress })
    );
  };

  return {
    busy,
    cancel,
    changeEncryption: (next: EncryptionState) => {
      setEncryption(next);
      setShowEncryptionError(false);
    },
    discard: () => setFailure(null),
    encryption,
    failure,
    /** The files on the panel: on their way, or stopped by a failure. */
    held: tab === "file" && (busy || failure) ? sending : [],
    keepMetadata,
    maxBytes: capabilities.data?.max_upload_bytes,
    mustSignIn,
    offerEncryption,
    offerMetadata,
    progress: failure?.at ?? progress,
    reset,
    result,
    sendCode,
    sendFiles,
    sendLink,
    setKeepMetadata,
    setTab,
    sharedKey,
    showEncryptionError,
    tab,
  };
}

/** The open tab, which a share from the system sheet picks. */
function useSharedTab(shared?: SharedDraft | null, initialTab = "file") {
  const [tab, setTab] = useState(initialTab);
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
  return { setTab, sharedKey, tab };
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
