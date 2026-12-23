import { cn } from "@tessera/ui/lib/utils";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";

import * as m from "@/paraglide/messages";

import { PagePins } from "./review/pin-layer";

/** A sheet of A4, until the page says otherwise. */
const A4 = 1 / Math.SQRT2;
/** Sharp enough to read, without a canvas a phone cannot allocate. */
const MAX_PIXELS = 2400 * 3400;

export type PdfState =
  | { status: "failed" }
  | { status: "loading" }
  | { pdf: PDFDocumentProxy; status: "ready" };

/** Opens the document at `url` for as long as the component is there. */
export function usePdf(url: string | undefined): PdfState {
  const [state, setState] = useState<PdfState>({ status: "loading" });

  useEffect(() => {
    if (!url) {
      return;
    }
    let left = false;
    let close = () => {
      left = true;
    };
    const open = async () => {
      try {
        const { openPdf } = await import("@/lib/pdf/open-pdf");
        if (left) {
          return;
        }
        const task = openPdf(url);
        close = () => {
          left = true;
          void task.destroy();
        };
        const pdf = await task.promise;
        if (!left) {
          setState({ pdf, status: "ready" });
        }
      } catch {
        if (!left) {
          setState({ status: "failed" });
        }
      }
    };
    void open();
    return () => {
      close();
      setState({ status: "loading" });
    };
  }, [url]);

  return state;
}

/**
 * The pages of a document in a scrolling column, each painted when it comes
 * near the screen and let go when it is far, so a long one stays light.
 */
export function PdfPages({
  className,
  file,
  pdf,
  title,
}: {
  className?: string;
  /** Its id in the share, where its pages can be commented on. */
  file?: string;
  pdf: PDFDocumentProxy;
  title: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(1);
  const [aspect, setAspect] = useState(A4);

  // Most documents have one page size, so the first page's holds every place
  useEffect(() => {
    let left = false;
    const measure = async () => {
      try {
        const page = await pdf.getPage(1);
        const { height, width } = page.getViewport({ scale: 1 });
        if (!left) {
          setAspect(width / height);
        }
      } catch {
        // A broken first page: its place stays the size of a sheet of A4
      }
    };
    void measure();
    return () => {
      left = true;
    };
  }, [pdf]);

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const middle = scroller.scrollTop + scroller.clientHeight / 2;
    const pages = [...scroller.querySelectorAll<HTMLElement>("[data-page]")];
    const under = pages.findLast((page) => page.offsetTop <= middle);
    setCurrent(Number(under?.dataset.page ?? 1));
  };

  return (
    <div className={cn("relative", className)}>
      <div
        aria-label={title}
        className="flex h-full flex-col gap-2.5 overflow-y-auto overscroll-contain p-3 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:gap-3 sm:p-5"
        onScroll={handleScroll}
        ref={scrollerRef}
        role="document"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scroll container has to be reachable by keyboard
        tabIndex={0}
      >
        {Array.from({ length: pdf.numPages }, (_, index) => (
          <PdfPage
            aspect={aspect}
            file={file}
            key={index + 1}
            number={index + 1}
            pdf={pdf}
          />
        ))}
      </div>
      {pdf.numPages > 1 && (
        <p className="pointer-events-none absolute right-3 bottom-3 rounded-lg border bg-raised/90 px-2 py-1 text-muted-foreground text-xs tabular-nums backdrop-blur-sm sm:right-5 sm:bottom-5">
          {m.share_pdf_page({ page: current, pages: pdf.numPages })}
        </p>
      )}
    </div>
  );
}

function PdfPage({
  aspect,
  file,
  number,
  pdf,
}: {
  aspect: number;
  file?: string;
  number: number;
  pdf: PDFDocumentProxy;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [own, setOwn] = useState<number | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) {
      return;
    }
    const watcher = new IntersectionObserver(
      ([entry]) => setNear(entry?.isIntersecting ?? false),
      { root: sheet.parentElement, rootMargin: "120% 0px" }
    );
    const sizer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry?.contentRect.width ?? 0))
    );
    watcher.observe(sheet);
    sizer.observe(sheet);
    return () => {
      watcher.disconnect();
      sizer.disconnect();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(near && canvas && width > 0)) {
      return;
    }
    let left = false;
    let task: RenderTask | undefined;
    const draw = async () => {
      const page = await pdf.getPage(number);
      if (left) {
        return;
      }
      const plain = page.getViewport({ scale: 1 });
      setOwn(plain.width / plain.height);
      const wanted = (width / plain.width) * Math.min(devicePixelRatio, 3);
      const most = Math.sqrt(MAX_PIXELS / (plain.width * plain.height));
      const viewport = page.getViewport({ scale: Math.min(wanted, most) });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({ canvas, viewport });
      await task.promise;
      canvas.dataset.painted = "";
      // As a picture would, for `DotReveal` around it
      canvas.dispatchEvent(new Event("load"));
    };
    const paint = async () => {
      try {
        await draw();
      } catch {
        // Cancelled because it scrolled away, or a broken page: it stays blank
      }
    };
    void paint();
    return () => {
      left = true;
      task?.cancel();
      // Frees the memory at once; Safari keeps it for long otherwise
      canvas.width = 0;
      canvas.height = 0;
      delete canvas.dataset.painted;
    };
  }, [near, number, pdf, width]);

  return (
    <div
      className="relative mx-auto w-full max-w-[54rem] shrink-0 rounded-sm bg-white ring-1 ring-foreground/8"
      data-page={number}
      ref={sheetRef}
      style={{ aspectRatio: own ?? aspect }}
    >
      <canvas
        className="size-full rounded-sm opacity-0 transition-opacity duration-300 data-painted:opacity-100"
        ref={canvasRef}
      />
      {file && <PagePins file={file} page={number} />}
    </div>
  );
}
