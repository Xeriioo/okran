import { cn } from "@tessera/ui/lib/utils";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/** Distance between dots, and the size of one, in CSS pixels. */
const CELL = 4;
const DOT = 2;
/** How far the shade reaches in from the edges: it stops short of the text. */
const DEPTH = 38;
/** How far around the pointer the edges answer. */
const REACH = 170;
const PULSE_SECONDS = 0.7;
const PULSE_SPEED = 420;

// Ordered dithering: a dot is drawn when the shade is above its threshold, so
// a gradient becomes a pattern that thins out instead of a blur.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (rank) => (rank + 0.5) / 16
);

interface Point {
  x: number;
  y: number;
}

interface Frame {
  height: number;
  pointer: Point;
  /** Seconds since the drop, or `null` when there is no ring to draw. */
  pulse: number | null;
  strength: number;
  width: number;
}

function shadeAt(x: number, y: number, frame: Frame): number {
  const { height, pointer, pulse, strength, width } = frame;
  const edge = Math.min(x, y, width - x, height - y);
  const distance = Math.hypot(x - pointer.x, y - pointer.y);
  let shade = 0;
  if (strength > 0 && edge < DEPTH) {
    const near = Math.exp(-(distance * distance) / (2 * REACH * REACH));
    shade = strength * (1 - edge / DEPTH) * (0.3 + 0.8 * near);
  }
  if (pulse !== null) {
    const ring = 1 - Math.abs(distance - pulse * PULSE_SPEED) / 34;
    shade = Math.max(shade, ring * (1 - pulse / PULSE_SECONDS) * 0.8);
  }
  return shade;
}

function draw(context: CanvasRenderingContext2D, frame: Frame) {
  context.clearRect(0, 0, frame.width, frame.height);
  for (let row = 0; row * CELL < frame.height; row += 1) {
    for (let column = 0; column * CELL < frame.width; column += 1) {
      const x = column * CELL + 1;
      const y = row * CELL + 1;
      const threshold = BAYER[(row % 4) * 4 + (column % 4)] ?? 1;
      if (shadeAt(x, y, frame) > threshold) {
        context.fillRect(x, y, DOT, DOT);
      }
    }
  }
}

/**
 * The surface giving way under a dragged file: dots gather along the edges
 * nearest the pointer, and a ring runs out from where the file was let go.
 *
 * Draws only while something changes, then stops.
 */
export function DitherField({
  active,
  className,
  pulse,
}: {
  active: boolean;
  className?: string;
  /** Raise by one to send a ring out. */
  pulse: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<Point | null>(null);
  const strength = useRef(0);
  const seenPulse = useRef(pulse);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!(canvas && context)) {
      return;
    }
    const dropped = pulse !== seenPulse.current;
    seenPulse.current = pulse;
    if (!active && !dropped && strength.current === 0) {
      return;
    }

    const box = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    context.scale(ratio, ratio);
    context.fillStyle = getComputedStyle(canvas).color;

    const goal = active ? 1 : 0;
    const started = performance.now();
    let request = 0;
    let last = started;

    const paint = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.05);
      last = now;
      strength.current = reduced
        ? goal
        : strength.current + (goal - strength.current) * (1 - 0.0001 ** step);
      if (Math.abs(goal - strength.current) < 0.01) {
        strength.current = goal;
      }
      const elapsed = Math.max(0, now - started) / 1000;
      const ringing = dropped && !reduced && elapsed < PULSE_SECONDS;
      draw(context, {
        height: box.height,
        pointer: pointer.current ?? { x: box.width / 2, y: box.height / 2 },
        pulse: ringing ? elapsed : null,
        strength: strength.current,
        width: box.width,
      });
      // At rest the pointer's own events ask for the next frame
      request =
        ringing || strength.current !== goal ? requestAnimationFrame(paint) : 0;
    };

    const follow = (event: DragEvent) => {
      const now = canvas.getBoundingClientRect();
      pointer.current = {
        x: event.clientX - now.left,
        y: event.clientY - now.top,
      };
      if (request === 0) {
        request = requestAnimationFrame(paint);
      }
    };

    request = requestAnimationFrame(paint);
    if (active) {
      window.addEventListener("dragover", follow);
    }
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("dragover", follow);
    };
  }, [active, pulse, reduced]);

  return (
    <canvas
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 size-full text-foreground/35",
        className
      )}
      ref={canvasRef}
    />
  );
}
