import { cn } from "@tessera/ui/lib/utils";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

import { DOT, clamp, createLoop } from "./dots/canvas";

/** The leading end of a moving bar, in dots. */
const COLUMNS = 26;
const ROWS = 2;
/** Dots per second. Two rows at different speeds never line up into a pattern. */
const SPEEDS = [15, 11];
/** Dots move whole places, so more frames than this would draw the same picture. */
const FRAME_MS = 1000 / 24;

/**
 * A thin bar whose leading end breaks up into dots, like the surface above it.
 * With `live` they stream off its end for as long as something is being sent,
 * so the bar is seen to work even while the number stands still.
 */
export function DitherBar({
  fraction,
  live = false,
  name,
}: {
  fraction: number;
  live?: boolean;
  name: string;
}) {
  const moving = !useReducedMotion() && live;
  return (
    <div className="relative my-1.5 h-1 overflow-hidden rounded-full bg-tile">
      <progress
        aria-label={name}
        className="sr-only"
        max={100}
        value={Math.floor(fraction * 100)}
      />
      <div
        className={cn(
          "absolute inset-0 transition-transform",
          // Reports come a few times a second; an even pace joins them into one
          moving ? "duration-500 ease-linear" : "duration-300 ease-out"
        )}
        style={{ transform: `translateX(${(fraction - 1) * 100}%)` }}
      >
        {moving ? <Stream /> : <Tip />}
      </div>
    </div>
  );
}

function Tip() {
  return (
    <>
      <div className="absolute inset-y-0 right-6 left-0 bg-foreground" />
      <div
        className="absolute inset-y-0 right-3 w-3 bg-foreground"
        style={{
          mask: "conic-gradient(#000 25%, #0000 0 50%, #000 0 75%, #0000 0) 0 0 / 4px 4px",
        }}
      />
      <div
        className="absolute inset-y-0 right-0 w-3 bg-foreground"
        style={{ mask: "conic-gradient(#000 25%, #0000 0) 0 0 / 4px 4px" }}
      />
    </>
  );
}

function Stream() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!(canvas && context)) {
      return;
    }
    let last = 0;
    const loop = createLoop(canvas, (now) => {
      if (now - last >= FRAME_MS) {
        last = now;
        paint(context, now / 1000);
      }
      return true;
    });
    loop.wake();
    return () => loop.stop();
  }, []);

  // Ahead of what is sent, so the solid part stays the true measure: the dots
  // are there from the first byte, and a full bar is solid to its end
  return (
    <>
      <div className="absolute inset-0 bg-foreground" />
      {/* One pixel a dot, enlarged: the browser keeps them square */}
      <canvas
        aria-hidden="true"
        className="absolute inset-y-0 left-full -ml-px h-full text-foreground [image-rendering:pixelated]"
        height={ROWS}
        ref={canvasRef}
        style={{ width: COLUMNS * DOT }}
        width={COLUMNS}
      />
    </>
  );
}

/** Dots leave the solid part, travel right and thin out on the way. */
function paint(context: CanvasRenderingContext2D, seconds: number) {
  context.clearRect(0, 0, COLUMNS, ROWS);
  context.fillStyle = getComputedStyle(context.canvas).color;
  // The end of the solid part breathes, or it would read as a fixed edge
  const solid = 0.1 + 0.1 * Math.sin(seconds * 2.6);
  for (let row = 0; row < ROWS; row += 1) {
    const travelled = Math.floor(seconds * (SPEEDS[row] ?? 12));
    for (let column = 0; column < COLUMNS; column += 1) {
      const along = (column / COLUMNS - solid) / (1 - solid);
      const density = clamp(1 - along) ** 1.4;
      if (scatter(column - travelled, row) < density) {
        context.fillRect(column, row, 1, 1);
      }
    }
  }
}

/** A number between 0 and 1 that belongs to a dot, wherever it has got to. */
function scatter(dot: number, row: number): number {
  const wave = Math.sin(dot * 127.1 + row * 311.7) * 43_758.545;
  return wave - Math.floor(wave);
}
