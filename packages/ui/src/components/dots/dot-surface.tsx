import { createLoop, fitCanvas, mix } from "@okran/ui/lib/dots/canvas";
import {
  RIPPLE_SECONDS,
  WAKE_SECONDS,
  drawSurface,
} from "@okran/ui/lib/dots/surface";
import type { Point } from "@okran/ui/lib/dots/surface";
import { disturbSea } from "@okran/ui/lib/dots/swell";
import { cn } from "@okran/ui/lib/utils";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/** The swell is slow enough that half the frames are plenty. */
const IDLE_FRAME_MS = 1000 / 30;
const WAKE_POINTS = 7;

interface SurfaceState {
  /** A file is held over the page. */
  dragging: boolean;
  /** How full the surface is, 0 to 1. */
  level: number;
  reduced: boolean;
}

/** What the surface remembers from one frame to the next. */
function createSurface(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  let state: SurfaceState = { dragging: false, level: 0, reduced: false };
  let dent = 0;
  let level = 0;
  let last = 0;
  let pointer: Point | null = null;
  let trail: { at: Point; time: number }[] = [];
  let ripples: { from: Point; start: number }[] = [];

  const paint = (now: number): boolean => {
    const { reduced } = state;
    trail = trail.filter(({ time }) => now - time < WAKE_SECONDS * 1000);
    ripples = ripples.filter(
      ({ start }) => now - start < RIPPLE_SECONDS * 1000
    );
    const goal = state.dragging ? 1 : 0;
    const moving =
      dent !== goal ||
      level !== state.level ||
      ripples.length > 0 ||
      trail.length > 0;
    if (!context || (!(moving || reduced) && now - last < IDLE_FRAME_MS)) {
      return true;
    }
    const step = Math.min((now - last) / 1000, 0.05);
    last = now;
    const follow = reduced ? 1 : 1 - 0.0001 ** step;
    dent = settle(mix(dent, goal, follow), goal);
    level = settle(mix(level, state.level, follow * 0.5), state.level);

    const size = fitCanvas(canvas, context);
    const styles = getComputedStyle(canvas);
    drawSurface(
      context,
      {
        ...size,
        dent,
        idle: 1 - dent * 0.7,
        level,
        pointer: pointer ?? { x: size.width / 2, y: size.height / 2 },
        ripples: ripples.map(({ from, start }) => ({
          age: Math.max(0, now - start) / 1000,
          from,
        })),
        seconds: reduced ? 0 : now / 1000,
        wake: trail.map(({ at, time }) => ({ age: (now - time) / 1000, at })),
      },
      {
        light: styles.getPropertyValue("--dent-light"),
        shadow: styles.getPropertyValue("--dent-shadow"),
      }
    );
    return !reduced;
  };

  const loop = createLoop(canvas, paint);

  return {
    follow: (event: MouseEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      const inside =
        pointer.x > 0 &&
        pointer.y > 0 &&
        pointer.x < box.width &&
        pointer.y < box.height;
      const time = performance.now();
      const spaced = time - (trail[0]?.time ?? 0) > 80;
      if (inside && spaced && !state.reduced) {
        trail = [{ at: pointer, time }, ...trail].slice(0, WAKE_POINTS);
      }
      loop.wake();
    },
    ripple: (from: Point | "bottom" | "pointer") => {
      if (state.reduced) {
        return;
      }
      const { clientHeight: height, clientWidth: width } = canvas;
      const center = { x: width / 2, y: height / 2 };
      let origin: Point;
      if (from === "bottom") {
        origin = { x: width / 2, y: height };
      } else if (from === "pointer") {
        origin = pointer ?? center;
      } else {
        origin = from;
      }
      ripples = [...ripples, { from: origin, start: performance.now() }];
      loop.wake();
    },
    stop: loop.stop,
    update: (next: SurfaceState) => {
      state = next;
      loop.wake();
    },
    wake: loop.wake,
  };
}

/** Ends an approach that would otherwise never quite arrive. */
function settle(value: number, goal: number): number {
  return Math.abs(goal - value) < 0.004 ? goal : value;
}

/**
 * A surface made of dots. It swells slowly, takes the pointer's wake, gives way
 * under a dragged file, fills up while files are sent, and ripples when one
 * lands or leaves. With reduced motion it is one still picture.
 */
export function DotSurface({
  className,
  dragging = false,
  level = 0,
  ripple = 0,
  rippleFrom = "pointer",
}: {
  className?: string;
  dragging?: boolean;
  level?: number;
  /** Raise by one to send a ripple out. */
  ripple?: number;
  rippleFrom?: "bottom" | "pointer";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surface = useRef<ReturnType<typeof createSurface> | null>(null);
  const seenRipple = useRef(ripple);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const current = createSurface(canvas);
    surface.current = current;
    current.wake();
    const resized = new ResizeObserver(current.wake);
    resized.observe(canvas);

    const press = (event: PointerEvent) => {
      if (canvas.parentElement?.contains(event.target as Node)) {
        const box = canvas.getBoundingClientRect();
        current.ripple({
          x: event.clientX - box.left,
          y: event.clientY - box.top,
        });
      }
    };
    window.addEventListener("pointermove", current.follow, { passive: true });
    window.addEventListener("dragover", current.follow, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    return () => {
      window.removeEventListener("pointermove", current.follow);
      window.removeEventListener("dragover", current.follow);
      window.removeEventListener("pointerdown", press);
      resized.disconnect();
      current.stop();
      surface.current = null;
    };
  }, []);

  useEffect(() => {
    surface.current?.update({ dragging, level, reduced });
  }, [dragging, level, reduced]);

  // Holding a file raises the sea behind the page a little, sending it a lot
  const sending = level > 0 && level < 1;
  const amount = sending ? 1 : Number(dragging) * 0.4;
  useEffect(() => {
    if (amount === 0) {
      return;
    }
    disturbSea({ amount, type: "stir" });
    return () => disturbSea({ amount: 0, type: "stir" });
  }, [amount]);

  useEffect(() => {
    if (ripple !== seenRipple.current) {
      seenRipple.current = ripple;
      surface.current?.ripple(rippleFrom);
      disturbSea({ type: "splash" });
    }
  }, [ripple, rippleFrom]);

  return (
    <canvas
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 size-full [--dent-light:rgb(0_0_0/0.09)] [--dent-shadow:rgb(0_0_0/0.16)] dark:[--dent-light:rgb(255_255_255/0.13)] dark:[--dent-shadow:rgb(0_0_0/0.7)]",
        className
      )}
      ref={canvasRef}
    />
  );
}
