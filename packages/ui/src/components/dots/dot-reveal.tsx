import {
  CELL,
  DOT,
  clamp,
  createLoop,
  fitCanvas,
  threshold,
} from "@okran/ui/lib/dots/canvas";
import type { Size } from "@okran/ui/lib/dots/canvas";
import { disturbSea } from "@okran/ui/lib/dots/swell";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const REVEAL_MS = 1100;
const WAVE_MS = 1100;

/** How open a cell is: 0 hides the picture, above 1 leaves it alone, in between shows it as a dot. */
type Openness = (x: number, y: number) => number;

/** The picture comes up as dots that close up from the middle outwards. */
function revealing(progress: number, { height, width }: Size): Openness {
  const reach = Math.hypot(width, height) / 2;
  return (x, y) => {
    const away = Math.hypot(x - width / 2, y - height / 2) / reach;
    return (progress * 1.6 - away * 0.6) * 2;
  };
}

/** A band of dots running up the picture, as it leaves for the visitor's device. */
function waving(progress: number, { height }: Size): Openness {
  const front = height + 60 - progress * (height + 120);
  return (_, y) =>
    1 + clamp(Math.abs(y - front) / 60 + progress * 0.35 - 0.05, 0, 1);
}

/**
 * Brings a preview up through a screen of dots, and sends a wave through it when
 * it is `launched`. It only ever covers the preview, never reads it: a file served
 * from another origin cannot be read back from a canvas.
 */
export function DotReveal({
  children,
  launched = false,
}: {
  children: React.ReactNode;
  /** The download just started. */
  launched?: boolean;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const play = useRef<((kind: "reveal" | "wave") => void) | null>(null);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const context = canvas?.getContext("2d");
    if (!(canvas && context && frame) || reduced) {
      return;
    }
    let started = 0;
    let kind: "reveal" | "wave" = "reveal";
    const loop = createLoop(canvas, (now) => {
      const size = fitCanvas(canvas, context);
      context.clearRect(0, 0, size.width, size.height);
      const progress =
        (now - started) / (kind === "reveal" ? REVEAL_MS : WAVE_MS);
      if (started === 0 || progress >= 1) {
        return false;
      }
      context.fillStyle = getComputedStyle(canvas).color;
      const openness = (kind === "reveal" ? revealing : waving)(progress, size);
      cover(context, size, openness);
      return true;
    });
    play.current = (next) => {
      kind = next;
      started = performance.now();
      loop.wake();
    };
    // The picture reports for itself. `load` does not bubble, but it is captured.
    const loaded = () => play.current?.("reveal");
    frame.addEventListener("load", loaded, { capture: true, once: true });
    if (frame.querySelector("video")) {
      loaded();
    }
    return () => {
      frame.removeEventListener("load", loaded, { capture: true });
      loop.stop();
      play.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    if (launched) {
      play.current?.("wave");
      disturbSea({ type: "splash" });
    }
  }, [launched]);

  return (
    <div className="relative" ref={frameRef}>
      {children}
      <canvas
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full text-panel"
        ref={canvasRef}
      />
    </div>
  );
}

function cover(
  context: CanvasRenderingContext2D,
  { height, width }: Size,
  openness: Openness
) {
  const rim = (CELL - DOT) / 2;
  for (let row = 0; row * CELL < height; row += 1) {
    for (let column = 0; column * CELL < width; column += 1) {
      const x = column * CELL;
      const y = row * CELL;
      const open = openness(x, y);
      const limit = threshold(column, row);
      if (open - 1 > limit) {
        continue;
      }
      context.fillRect(x, y, CELL, CELL);
      if (open > limit) {
        // A hole in the cover, so the dot has the picture's own colour
        context.clearRect(x + rim, y + rim, DOT, DOT);
      }
    }
  }
}
