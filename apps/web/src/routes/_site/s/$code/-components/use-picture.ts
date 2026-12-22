import { useEffect, useState } from "react";

const TYPES: Record<string, string> = {
  avif: "image/avif",
  bmp: "image/bmp",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Whether a photo is better handed to the system's share sheet: on a phone that
 * is where "Save image" puts it among the other photos, while a download ends
 * up in a folder few people open.
 */
export const SHARES_PHOTOS =
  matchMedia("(pointer: coarse)").matches &&
  typeof navigator.canShare === "function" &&
  navigator.canShare({
    files: [new File(["x"], "photo.jpg", { type: "image/jpeg" })],
  });

/**
 * The full picture. Kept as a file where it may be shared, because the sheet
 * only opens straight from the tap: there is no time to fetch it then.
 */
export function usePicture(
  url: string,
  name: string,
  wanted: boolean
): { file: File | null; src: string | undefined } {
  const [held, setHeld] = useState<{ file: File; src: string } | null>(null);
  const [direct, setDirect] = useState(!SHARES_PHOTOS);

  useEffect(() => {
    if (!wanted || direct) {
      return;
    }
    const abort = new AbortController();
    let src = "";
    const fetchIt = async () => {
      try {
        const response = await fetch(url, { signal: abort.signal });
        if (!response.ok) {
          throw new Error(response.statusText);
        }
        const extension = name.split(".").pop()?.toLowerCase() ?? "";
        const file = new File([await response.blob()], name, {
          type: TYPES[extension] ?? "image/jpeg",
        });
        if (!abort.signal.aborted) {
          src = URL.createObjectURL(file);
          setHeld({ file, src });
        }
      } catch {
        // Served from a store that does not let scripts read it: an <img> can
        if (!abort.signal.aborted) {
          setDirect(true);
        }
      }
    };
    void fetchIt();
    return () => {
      abort.abort();
      URL.revokeObjectURL(src);
      setHeld(null);
    };
  }, [direct, name, url, wanted]);

  if (direct) {
    return { file: null, src: wanted ? url : undefined };
  }
  return { file: held?.file ?? null, src: held?.src };
}
