import * as m from "@/paraglide/messages";

/** Takes the stub button's place while the upload runs, at the same size, so nothing moves. */
export function UploadProgress({ progress }: { progress: number }) {
  const rounded = Math.round(progress);
  return (
    <div className="relative flex h-12 items-center justify-between overflow-hidden rounded-lg border bg-muted/60 px-4 text-base">
      <progress
        aria-label={m.upload_in_progress()}
        className="sr-only"
        max={100}
        value={rounded}
      />
      <div
        className="absolute inset-0 origin-left bg-primary/20 transition-transform duration-300 ease-out"
        style={{ transform: `scaleX(${progress / 100})` }}
      />
      <span aria-hidden="true" className="relative font-medium">
        {m.upload_in_progress()}
      </span>
      <span aria-hidden="true" className="relative tabular-nums">
        {rounded}%
      </span>
    </div>
  );
}
