import { cn } from "@tessera/ui/lib/utils";
import { useReducedMotion } from "motion/react";
import { useEffect, useEffectEvent, useRef } from "react";

import { DOT, clamp, createLoop, mix } from "./dots/canvas";

/** Rows of dots in a bar that is filling. */
const ROWS = 3;
/** How far ahead of the solid part dots land, in columns. */
const REACH = 26;
/** How long a dot takes to reach its place, and from how many columns back. */
const FLIGHT_MS = 380;
const FLIGHT = 10;
/** Seconds for the front to cover most of the way to the latest report. */
const CATCH_UP = 0.35;
/** Dots move whole places, so more frames than this would draw the same picture. */
const FRAME_MS = 1000 / 30;

/**
 * A thin bar in dots, like the surface above it. With `live` it grows from left
 * to right one dot at a time: each leaves the solid part and settles at random
 * just ahead of it, and the solid part closes up behind them.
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
  const filling = !useReducedMotion() && live;
  return (
    <div
      className={cn(
        "relative my-1.5 overflow-hidden rounded-full bg-tile",
        filling ? "h-1.5" : "h-1"
      )}
    >
      <progress
        aria-label={name}
        className="sr-only"
        max={100}
        value={Math.floor(fraction * 100)}
      />
      {filling ? (
        <Filling fraction={fraction} />
      ) : (
        <div
          className="absolute inset-0 transition-transform duration-300 ease-out"
          style={{ transform: `translateX(${(fraction - 1) * 100}%)` }}
        >
          <Tip />
        </div>
      )}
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

function Filling({ fraction }: { fraction: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useEffectEvent(() => fraction);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!(canvas && context)) {
      return;
    }
    let front = 0;
    let last = 0;
    /** When each dot set off for its place; 0 while it has not. */
    let left = new Float64Array(0);

    const sizer = new ResizeObserver(() => {
      const columns = Math.max(1, Math.round(canvas.clientWidth / DOT));
      if (canvas.width !== columns) {
        canvas.width = columns;
        left = new Float64Array(columns * ROWS);
      }
    });
    sizer.observe(canvas);

    const loop = createLoop(canvas, (now) => {
      const elapsed = now - last;
      if (elapsed < FRAME_MS) {
        return true;
      }
      last = now;
      const wanted = target();
      // Sent again from the start
      if (wanted < front - 0.02) {
        front = wanted;
        left.fill(0);
      }
      const step = Math.min(elapsed, 100) / 1000;
      front = mix(front, wanted, 1 - Math.exp((-3 * step) / CATCH_UP));
      paint(context, left, front, now);
      return true;
    });
    loop.wake();
    return () => {
      loop.stop();
      sizer.disconnect();
    };
  }, []);

  // One pixel a dot, enlarged: the browser keeps them square
  return (
    <canvas
      aria-hidden="true"
      className="absolute inset-0 size-full text-foreground [image-rendering:pixelated]"
      height={ROWS}
      ref={canvasRef}
    />
  );
}

function paint(
  context: CanvasRenderingContext2D,
  left: Float64Array,
  front: number,
  now: number
) {
  const { width } = context.canvas;
  context.clearRect(0, 0, width, ROWS);
  context.fillStyle = getComputedStyle(context.canvas).color;
  // Solid up to what is really sent; the dots are ahead of it
  const solid = front * width;
  const beat = Math.floor(now / 140);

  for (let index = 0; index < left.length; index += 1) {
    const column = Math.floor(index / ROWS);
    const row = index % ROWS;
    // Squared, so most places fill just before the solid part gets there
    const ahead = column - solid;
    if (ahead >= scatter(index) ** 2 * REACH) {
      // The places about to be taken glint, so a slow upload is not a still one
      if (ahead < REACH && scatter(index + beat * 7919) < 0.12) {
        context.globalAlpha = 0.28;
        context.fillRect(column, row, 1, 1);
      }
      continue;
    }
    left[index] ||= now;
    const flown = clamp((now - (left[index] ?? now)) / FLIGHT_MS);
    const still = (1 - flown) ** 3;
    context.globalAlpha = mix(1, 0.35, still);
    context.fillRect(column - Math.round(still * FLIGHT), row, 1, 1);
  }
  context.globalAlpha = 1;
}

/** A number between 0 and 1 that belongs to a place, the same on every frame. */
function scatter(place: number): number {
  const wave = Math.sin(place * 127.1 + 311.7) * 43_758.545;
  return wave - Math.floor(wave);
}
