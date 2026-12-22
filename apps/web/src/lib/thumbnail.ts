/** The longest side of a thumbnail: sharp on a large tile of a phone's screen. */
const EDGE = 640;
/** What the server takes (128 KiB), with a little room. */
const MAX_BYTES = 124 * 1024;
const QUALITIES = [0.8, 0.65, 0.5, 0.35];
/** A phone's video can take a while to seek; past this it goes without a picture. */
const VIDEO_TIMEOUT_MS = 8000;

/**
 * A small picture of a photo or a video, or `null` for anything else and for
 * what this browser cannot read. Made here because the sender's device has the
 * file at hand and the server would have to decode it.
 */
export async function thumbnailOf(file: File): Promise<Blob | null> {
  try {
    if (file.type.startsWith("image/")) {
      const picture = await createImageBitmap(file);
      try {
        return await shrink(picture, picture.width, picture.height);
      } finally {
        picture.close();
      }
    }
    return file.type.startsWith("video/") ? await frameOf(file) : null;
  } catch {
    // Not a picture this browser can open: the tile shows an icon instead
    return null;
  }
}

async function shrink(
  picture: CanvasImageSource,
  width: number,
  height: number
): Promise<Blob | null> {
  const scale = Math.min(1, EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    return null;
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const webp = await smallEnough(canvas, "image/webp");
  if (webp) {
    return webp;
  }
  // Safari cannot write WebP. JPEG has no transparency, so lay it on white.
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return smallEnough(canvas, "image/jpeg");
}

async function smallEnough(
  canvas: HTMLCanvasElement,
  type: string
): Promise<Blob | null> {
  for (const quality of QUALITIES) {
    // One at a time: the next is only made when this one is too large
    // oxlint-disable-next-line no-await-in-loop
    const blob = await encode(canvas, type, quality);
    if (blob?.type !== type) {
      return null;
    }
    if (blob.size <= MAX_BYTES) {
      return blob;
    }
  }
  return null;
}

function encode(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  // oxlint-disable-next-line promise/avoid-new -- toBlob only takes a callback
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

/** A frame a moment in: the very first one is often black. */
async function frameOf(file: File): Promise<Blob | null> {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await happened(video, "loadeddata");
    video.currentTime = Math.min(1, video.duration / 4 || 0);
    await happened(video, "seeked");
    return await shrink(video, video.videoWidth, video.videoHeight);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function happened(video: HTMLVideoElement, event: string): Promise<void> {
  // oxlint-disable-next-line promise/avoid-new -- media elements only report through events
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("the video took too long")),
      VIDEO_TIMEOUT_MS
    );
    const settle = (finish: () => void) => () => {
      clearTimeout(timer);
      finish();
    };
    video.addEventListener(event, settle(resolve), { once: true });
    video.addEventListener(
      "error",
      settle(() => reject(new Error("the video cannot be read"))),
      { once: true }
    );
  });
}
