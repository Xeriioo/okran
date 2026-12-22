import type { PDFDocumentLoadingTask } from "pdfjs-dist";
// The legacy build: the plain one needs a browser from this year, and whoever
// opens a link may be on an older phone.
import {
  getDocument,
  GlobalWorkerOptions,
} from "pdfjs-dist/legacy/build/pdf.mjs";
// oxlint-disable-next-line import/default -- `?url` makes Vite export the address, whatever the file exports
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import jbig2Url from "pdfjs-dist/wasm/jbig2.wasm?url";
import openjpegUrl from "pdfjs-dist/wasm/openjpeg.wasm?url";
import qcmsUrl from "pdfjs-dist/wasm/qcms_bg.wasm?url";

GlobalWorkerOptions.workerSrc = workerUrl;

/** Decoders for the images scanners put in PDFs, fetched only when a page has one. */
const DECODERS: Record<string, string> = {
  "jbig2.wasm": jbig2Url,
  "openjpeg.wasm": openjpegUrl,
  "qcms_bg.wasm": qcmsUrl,
};

class BundledDecoders {
  // An instance method because PDF.js calls it on one
  // oxlint-disable-next-line class-methods-use-this
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = DECODERS[filename];
    const response = url ? await fetch(url) : null;
    if (!response?.ok) {
      throw new Error(`no such decoder: ${filename}`);
    }
    return new Uint8Array(await response.arrayBuffer());
  }
}

/**
 * Opens a PDF. Only what the pages on screen need is fetched, in ranges, so a
 * large document opens as fast as a small one. `destroy()` the task when done.
 *
 * Nothing in the file runs: PDF.js has no script engine unless one is given to
 * it, links are not drawn, and pages are only painted on a canvas.
 */
export function openPdf(url: string): PDFDocumentLoadingTask {
  return getDocument({
    BinaryDataFactory: BundledDecoders,
    disableAutoFetch: true,
    disableStream: true,
    url,
    useWorkerFetch: false,
  });
}
