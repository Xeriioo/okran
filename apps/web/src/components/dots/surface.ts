import { CELL, DOT, clamp, threshold } from "./canvas";
import type { Size } from "./canvas";

/** How far the dent reaches in from the edges, and around the pointer. */
const DEPTH = 74;
const REACH = 150;
const RIPPLE_SPEED = 300;
export const RIPPLE_SECONDS = 1.4;
/** How long the pointer's wake stays, in seconds. */
export const WAKE_SECONDS = 0.6;

export interface Point {
  x: number;
  y: number;
}

export interface SurfaceFrame extends Size {
  /** How much a held file presses the surface in, 0 to 1. */
  dent: number;
  /** How much the surface moves on its own, 0 to 1. */
  idle: number;
  /** How full it is, 0 to 1. */
  level: number;
  pointer: Point;
  ripples: { age: number; from: Point }[];
  seconds: number;
  /** Where the pointer was lately, and how long ago. */
  wake: { age: number; at: Point }[];
}

/** The two sides of a relief: the one turned from the light, and the one facing it. */
export interface Ink {
  light: string;
  shadow: string;
}

function wall(distance: number): number {
  return Math.max(0, 1 - distance / DEPTH) ** 1.4;
}

/**
 * The surface is lit from above, so where it is pressed in, the top and left
 * walls are dark and the bottom and right ones catch the light.
 */
function dentAt(x: number, y: number, frame: SurfaceFrame): number {
  if (frame.dent === 0) {
    return 0;
  }
  const { height, pointer, width } = frame;
  const away = (x - pointer.x) ** 2 + (y - pointer.y) ** 2;
  const near = Math.exp(-away / (2 * REACH * REACH));
  const dark = Math.max(wall(y), wall(x));
  const lit = Math.max(wall(height - y), wall(width - x));
  return frame.dent * (0.15 + 0.95 * near) * (1.25 * dark - 0.85 * lit);
}

/** Two rings, one behind the other. One side of each faces the light, the other does not. */
function ripplesAt(x: number, y: number, frame: SurfaceFrame): number {
  let shade = 0;
  for (const { age, from } of frame.ripples) {
    const dx = x - from.x;
    const dy = y - from.y;
    const distance = Math.hypot(dx, dy);
    const front = age * RIPPLE_SPEED;
    const first = Math.max(0, 1 - Math.abs(distance - front) / 34);
    const second =
      front > 70 ? Math.max(0, 1 - Math.abs(distance - front + 70) / 34) : 0;
    shade +=
      (((first + second * 0.55) * (dx + dy)) / Math.max(distance, 1)) *
      (1 - age / RIPPLE_SECONDS) *
      1.1;
  }
  return shade;
}

function wakeAt(x: number, y: number, frame: SurfaceFrame): number {
  let shade = 0;
  for (const [index, { age, at }] of frame.wake.entries()) {
    const spread = 26 + age * 78;
    const away = (x - at.x) ** 2 + (y - at.y) ** 2;
    shade +=
      Math.exp(-away / (2 * spread * spread)) *
      (index % 2 === 0 ? 0.34 : -0.3) *
      (1 - age / WAKE_SECONDS);
  }
  return shade;
}

/** Slow swell along the edges. The middle stays calm, since that is where the words are. */
function swellAt(x: number, y: number, frame: SurfaceFrame): number {
  const { height, seconds, width } = frame;
  const clear = clamp(
    Math.hypot(
      (x - width / 2) / (width * 0.36),
      (y - height / 2) / (height * 0.42)
    ) - 0.62
  );
  if (clear === 0) {
    return 0;
  }
  const drift = Math.sin(y * 0.02 + seconds * 0.5) * 1.3;
  const swell =
    Math.sin(x * 0.017 + seconds * 0.9 + drift) * 0.6 +
    Math.sin(y * 0.031 - x * 0.008 - seconds * 0.7) * 0.45;
  return Math.max(0, swell) * clear * 0.36 * frame.idle;
}

/** Fills from the bottom, brightest at the waterline. */
function levelAt(x: number, y: number, frame: SurfaceFrame): number {
  if (frame.level <= 0) {
    return 0;
  }
  const line =
    frame.height * (1 - frame.level) +
    Math.sin(x * 0.03 + frame.seconds * 3) * 5;
  return y > line ? 0.16 + 0.34 * Math.max(0, 1 - (y - line) / 46) : 0;
}

/** How far a spot is in shadow (above zero) or in the light (below). */
export function shadeAt(x: number, y: number, frame: SurfaceFrame): number {
  return clamp(
    dentAt(x, y, frame) +
      ripplesAt(x, y, frame) +
      wakeAt(x, y, frame) -
      swellAt(x, y, frame) -
      levelAt(x, y, frame),
    -1,
    1
  );
}

export function drawSurface(
  context: CanvasRenderingContext2D,
  frame: SurfaceFrame,
  ink: Ink
) {
  context.clearRect(0, 0, frame.width, frame.height);
  for (let row = 0; row * CELL < frame.height; row += 1) {
    for (let column = 0; column * CELL < frame.width; column += 1) {
      const x = column * CELL;
      const y = row * CELL;
      const shade = shadeAt(x + CELL / 2, y + CELL / 2, frame);
      const amount = Math.abs(shade);
      if (shade > 0.05) {
        // A soft body under the dots, so the deep end reads as shadow
        context.fillStyle = ink.shadow;
        context.globalAlpha = amount * amount * 0.6;
        context.fillRect(x, y, CELL, CELL);
        context.globalAlpha = 1;
      }
      if (amount > threshold(column, row)) {
        context.fillStyle = shade > 0 ? ink.shadow : ink.light;
        context.fillRect(x + 1, y + 1, DOT, DOT);
      }
    }
  }
}
