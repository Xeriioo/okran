/** Distance between two dots of a surface, and the size of one, in CSS pixels. */
export const CELL = 4;
export const DOT = 2;

/**
 * Ordered dithering: a dot is drawn when its shade is above the threshold of its
 * place in a 4x4 tile, so a gradient thins out into a pattern instead of a blur.
 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (rank) => (rank + 0.5) / 16
);

export function threshold(column: number, row: number): number {
  return BAYER[(row % 4) * 4 + (column % 4)] ?? 1;
}

export function clamp(value: number, low = 0, high = 1): number {
  return Math.max(low, Math.min(high, value));
}

export function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** Slow at both ends. */
export function smooth(value: number): number {
  const at = clamp(value);
  return at * at * (3 - 2 * at);
}

export interface Size {
  height: number;
  width: number;
}

/** Sizes the bitmap to the element and the screen. Leaves it alone when it fits already. */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D
): Size {
  const { clientHeight: height, clientWidth: width } = canvas;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const [columns, rows] = [
    Math.round(width * ratio),
    Math.round(height * ratio),
  ];
  if (canvas.width !== columns || canvas.height !== rows) {
    canvas.width = columns;
    canvas.height = rows;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { height, width };
}

/**
 * Runs `paint` on every frame until it returns `false`, then waits for `wake`.
 * Stops while the element is off screen or the tab hidden, so a page left open
 * costs nothing.
 */
export function createLoop(
  element: HTMLElement,
  paint: (now: number) => boolean
) {
  let request = 0;
  let visible = true;
  let running = false;

  const tick = (now: number) => {
    running = paint(now);
    request = running && visible ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    running = true;
    if (request === 0 && visible) {
      request = requestAnimationFrame(tick);
    }
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible && running) {
      wake();
    }
  });
  observer.observe(element);
  // Colours are read from the page as it paints, so a new theme needs a frame
  const theme = new MutationObserver(wake);
  theme.observe(document.documentElement, {
    attributeFilter: ["class", "data-accent", "data-theme"],
  });

  return {
    stop: () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      theme.disconnect();
    },
    wake,
  };
}
