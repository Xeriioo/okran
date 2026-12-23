import { clamp, createLoop, fitCanvas, mix } from "@okran/ui/lib/dots/canvas";
import type { Size } from "@okran/ui/lib/dots/canvas";
import type { Point } from "@okran/ui/lib/dots/surface";
import { onSea } from "@okran/ui/lib/dots/swell";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

const ROWS = 34;
const SPLASH_SECONDS = 4;
/** The sea is slow enough that half the frames are plenty. */
const FRAME_MS = 1000 / 30;
/** Room left around words that lie straight on the sea. */
const CALM_MARGIN = 28;

interface Sea extends Size {
  /** Boxes to leave empty, in the canvas's own coordinates. */
  calm: DOMRect[];
  /** How far the waves have travelled. Runs faster than the clock in rough weather. */
  drift: number;
  pointer: Point | null;
  rough: number;
  /** Seconds since each splash. */
  splashes: number[];
}

/** Three swells across each other, from about -1.7 to 1.7. */
function heightAt(across: number, row: number, drift: number): number {
  return (
    Math.sin(across * 0.05 + row * 0.5 - drift * 1.1) * 0.6 +
    Math.sin(across * 0.021 - row * 0.31 + drift * 0.7) * 0.7 +
    Math.sin(across * 0.03 + row * 0.2 + drift * 0.5) * 0.4
  );
}

/** The wave a splash sends out, flattened the way the sea is by the view. */
function splashAt(x: number, y: number, sea: Sea): number {
  let lift = 0;
  for (const age of sea.splashes) {
    const away = Math.hypot(x - sea.width / 2, (y - sea.height * 0.25) * 2.2);
    lift +=
      Math.max(0, 1 - Math.abs(away - age * 420) / 90) *
      (1 - age / SPLASH_SECONDS) *
      2.2;
  }
  return lift;
}

/** A gentle rise under the pointer. */
function pointerAt(x: number, y: number, { pointer }: Sea): number {
  if (!pointer) {
    return 0;
  }
  const away = (x - pointer.x) ** 2 + ((y - pointer.y) * 1.8) ** 2;
  return Math.exp(-away / 11_000) * 0.9;
}

/** 0 over words, 1 away from them. */
function clearOf(x: number, y: number, calm: DOMRect[]): number {
  let open = 1;
  for (const { bottom, left, right, top } of calm) {
    const away = Math.hypot(
      Math.max(left - x, x - right, 0),
      Math.max(top - y, y - bottom, 0)
    );
    open = Math.min(open, away / CALM_MARGIN);
  }
  return open;
}

/** Rows of dots, closer together and fainter towards the horizon. */
function drawSea(context: CanvasRenderingContext2D, sea: Sea) {
  const { calm, drift, height, rough, width } = sea;
  context.clearRect(0, 0, width, height);
  for (let row = 0; row < ROWS; row += 1) {
    const near = row / (ROWS - 1);
    // Leaves room above the horizon for the crests
    const line = 24 + height * near ** 1.7;
    const gap = 9 + 22 * near ** 1.3;
    const swing = (4 + 20 * near) * (1 + rough * 0.5);
    const size = 1 + 1.5 * near;
    const first = ((width / 2) % gap) - gap - (row % 2) * (gap / 2);
    for (let x = first; x < width + gap; x += gap) {
      const wave = heightAt(((x - width / 2) / gap) * 9, row, drift);
      const lift = splashAt(x, line, sea) + pointerAt(x, line, sea);
      const y = line - (wave + lift) * swing;
      // Crests catch the light, and the horizon fades out
      const light = 0.06 + 0.36 * Math.max(0, (wave + 1.2) / 2.6) + lift * 0.2;
      context.globalAlpha =
        clamp(light, 0, 0.6) *
        Math.min(1, row / 6 + 0.25) *
        clearOf(x, y, calm);
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }
  context.globalAlpha = 1;
}

function createSea(canvas: HTMLCanvasElement, reduced: boolean) {
  const context = canvas.getContext("2d");
  let last = 0;
  let drift = 12;
  let rough = 0;
  let goal = 0;
  let pointer: Point | null = null;
  let splashes: number[] = [];

  const loop = createLoop(canvas, (now) => {
    if (!context) {
      return false;
    }
    if (!reduced && now - last < FRAME_MS) {
      return true;
    }
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    rough = mix(rough, goal, Math.min(1, step * 2));
    drift += reduced ? 0 : step * (1 + rough * 2.5);
    splashes = splashes.filter((start) => now - start < SPLASH_SECONDS * 1000);

    const size = fitCanvas(canvas, context);
    const box = canvas.getBoundingClientRect();
    context.fillStyle = getComputedStyle(canvas).color;
    drawSea(context, {
      ...size,
      calm: [...document.querySelectorAll("[data-calm-sea]")].map((words) => {
        const { height, left, top, width } = words.getBoundingClientRect();
        return new DOMRect(left - box.left, top - box.top, width, height);
      }),
      drift,
      pointer,
      rough,
      splashes: splashes.map((start) => Math.max(0, now - start) / 1000),
    });
    return !reduced;
  });

  const forget = onSea((event) => {
    if (reduced) {
      return;
    }
    if (event.type === "splash") {
      splashes = [...splashes, performance.now()];
    } else {
      goal = event.amount;
    }
  });

  return {
    follow: (event: MouseEvent) => {
      if (!reduced) {
        const box = canvas.getBoundingClientRect();
        pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      }
    },
    stop: () => {
      forget();
      loop.stop();
    },
    wake: loop.wake,
  };
}

/**
 * A sea of dots along the bottom of the public pages. It rolls on its own,
 * roughens while files are held or sent, and carries a wave when one lands or
 * leaves. Words that lie on it without a panel of their own ask for calm with
 * `data-calm-sea`. With reduced motion it is one still picture.
 */
export function DotSea() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const sea = createSea(canvas, reduced);
    sea.wake();
    const resized = new ResizeObserver(sea.wake);
    resized.observe(canvas);
    window.addEventListener("pointermove", sea.follow, { passive: true });
    window.addEventListener("dragover", sea.follow, { passive: true });
    return () => {
      window.removeEventListener("pointermove", sea.follow);
      window.removeEventListener("dragover", sea.follow);
      resized.disconnect();
      sea.stop();
    };
  }, [reduced]);

  return (
    <canvas
      aria-hidden="true"
      className="fade-in pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[44lvh] w-full animate-in duration-1000"
      ref={canvasRef}
    />
  );
}
