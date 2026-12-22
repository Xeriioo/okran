import { cn } from "@tessera/ui/lib/utils";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/** Distance between dots, and the size of one, in CSS pixels. */
const CELL = 4;
const DOT = 2;
/** How far the dent reaches in from the edges, and around the pointer. */
const DEPTH = 74;
const REACH = 150;
const PULSE_SECONDS = 0.9;
const PULSE_SPEED = 380;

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

/** The two sides of a dent: the one turned from the light, and the one facing it. */
interface Ink {
  light: string;
  shadow: string;
}

/**
 * How far a spot is in shadow (above zero) or in the light (below). The surface
 * is lit from above, so where it is pressed in, the top and left walls are dark
 * and the bottom and right ones catch the light.
 */
function shadeAt(x: number, y: number, frame: Frame): number {
  const { height, pointer, pulse, strength, width } = frame;
  const dx = x - pointer.x;
  const dy = y - pointer.y;
  let shade = 0;
  if (strength > 0) {
    const near = Math.exp(-(dx * dx + dy * dy) / (2 * REACH * REACH));
    const dark = Math.max(wall(y), wall(x));
    const lit = Math.max(wall(height - y), wall(width - x));
    shade = strength * (0.2 + 0.8 * near) * (1.2 * dark - 0.8 * lit);
  }
  if (pulse !== null) {
    const distance = Math.hypot(dx, dy);
    const ring = 1 - Math.abs(distance - pulse * PULSE_SPEED) / 40;
    // One side of the ripple faces the light, the other does not
    const facing = (dx + dy) / Math.max(distance, 1);
    shade += Math.max(0, ring) * (1 - pulse / PULSE_SECONDS) * facing * 0.8;
  }
  return Math.max(-1, Math.min(1, shade));
}

function wall(distance: number) {
  return Math.max(0, 1 - distance / DEPTH) ** 1.4;
}

function draw(context: CanvasRenderingContext2D, frame: Frame, ink: Ink) {
  context.clearRect(0, 0, frame.width, frame.height);
  for (let row = 0; row * CELL < frame.height; row += 1) {
    for (let column = 0; column * CELL < frame.width; column += 1) {
      const x = column * CELL;
      const y = row * CELL;
      const shade = shadeAt(x + CELL / 2, y + CELL / 2, frame);
      const amount = Math.abs(shade);
      context.fillStyle = shade > 0 ? ink.shadow : ink.light;
      if (shade > 0.05) {
        // A soft body under the dots, so the deep end reads as shadow
        context.globalAlpha = amount * amount * 0.6;
        context.fillRect(x, y, CELL, CELL);
      }
      if (amount > (BAYER[(row % 4) * 4 + (column % 4)] ?? 1)) {
        context.globalAlpha = 1;
        context.fillRect(x + 1, y + 1, DOT, DOT);
      }
    }
  }
}

/**
 * The surface giving way under a dragged file: its walls darken and catch the
 * light around the pointer, in dots, and a ripple runs out from where the file
 * was let go.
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
  /** Raise by one to send a ripple out. */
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
    const styles = getComputedStyle(canvas);
    const ink = {
      light: styles.getPropertyValue("--dent-light"),
      shadow: styles.getPropertyValue("--dent-shadow"),
    };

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
      draw(
        context,
        {
          height: box.height,
          pointer: pointer.current ?? { x: box.width / 2, y: box.height / 2 },
          pulse: ringing ? elapsed : null,
          strength: strength.current,
          width: box.width,
        },
        ink
      );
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
        "pointer-events-none absolute inset-0 size-full [--dent-light:rgb(0_0_0/0.07)] [--dent-shadow:rgb(0_0_0/0.16)] dark:[--dent-light:rgb(255_255_255/0.1)] dark:[--dent-shadow:rgb(0_0_0/0.7)]",
        className
      )}
      ref={canvasRef}
    />
  );
}
