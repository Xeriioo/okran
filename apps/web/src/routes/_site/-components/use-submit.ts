import { toast } from "@tessera/ui/components/toast";
import type { UploadResultData } from "@tessera/upload";
import { useState } from "react";

import { apiErrorMessage } from "@/lib/api-error";
import * as m from "@/paraglide/messages";

export type SubmitStatus = "idle" | "uploading" | "done";

/**
 * Owns the submit interaction shared by every upload tab: `run` calls the API
 * and reports progress, and `result` is set once it finishes.
 *
 * States: idle -> (start) -> uploading -> done -> (reset) -> idle
 *         uploading -> (failure) -> idle, with a toast
 */
export function useSubmit() {
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<UploadResultData | null>(null);

  const reset = () => {
    setStatus("idle");
    setProgress(0);
    setResult(null);
  };

  // Ignored while a submit is already in flight (status !== "idle").
  const start = async (
    run: (onProgress: (percent: number) => void) => Promise<UploadResultData>
  ) => {
    if (status !== "idle") {
      return;
    }
    setStatus("uploading");
    setProgress(0);

    try {
      setResult(await run(setProgress));
      setStatus("done");
    } catch (error) {
      reset();
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.add({
          description: apiErrorMessage(error, m.common_try_again()),
          title: m.upload_failed(),
          type: "error",
        });
      }
    }
  };

  return { progress, reset, result, start, status };
}
