import { clamp, mix, smooth } from "./canvas";
import type { Point } from "./surface";

/** Dots along one side of an icon, and how far apart they are in CSS pixels. */
const GRID = 30;
const ICON_STEP = 3;
const TEXT_STEP = 4;
const MORPH_MS = 760;
const POUR_MS = 620;

/** What to draw, in dots, around the middle of the canvas. */
export interface Glyph {
  points: Point[];
  step: number;
}

/** An icon's outline as dots. `paths` are drawn on Tabler's 24 by 24 grid. */
export function iconGlyph(paths: string[]): Glyph {
  const canvas = document.createElement("canvas");
  canvas.width = GRID;
  canvas.height = GRID;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return { points: [], step: ICON_STEP };
  }
  context.scale(GRID / 24, GRID / 24);
  context.lineWidth = 1.7;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const path of paths) {
    context.stroke(new Path2D(path));
  }
  const { data } = context.getImageData(0, 0, GRID, GRID);
  const points: Point[] = [];
  for (let row = 0; row < GRID; row += 1) {
    for (let column = 0; column < GRID; column += 1) {
      if ((data[(row * GRID + column) * 4 + 3] ?? 0) > 107) {
        points.push({
          x: (column - GRID / 2 + 0.5) * ICON_STEP,
          y: (row - GRID / 2 + 0.5) * ICON_STEP,
        });
      }
    }
  }
  return { points, step: ICON_STEP };
}

// 3 by 5 digits, one bit per pixel, then the percent sign on 8 by 10
const DIGITS = [
  "111101101101111",
  "010110010010111",
  "111001111100111",
  "111001111001111",
  "101101111001001",
  "111100111001111",
  "111100111101111",
  "111001010010010",
  "111101111101111",
  "111101111001111",
];
const PERCENT = [
  "11000001",
  "11000011",
  "00000110",
  "00001100",
  "00011000",
  "00110000",
  "01100000",
  "11000000",
  "10000011",
  "00000011",
];

/** A number, with or without a percent sign, as dots. */
export function numberGlyph(text: string): Glyph {
  const points: Point[] = [];
  let left = 0;
  for (const character of text) {
    if (character === "%") {
      for (const [y, line] of PERCENT.entries()) {
        for (const [x, bit] of [...line].entries()) {
          if (bit === "1") {
            points.push({ x: left + x, y });
          }
        }
      }
      left += 10;
      continue;
    }
    // Each pixel of a digit is two dots wide and two tall
    for (const [index, bit] of [
      ...(DIGITS[Number(character)] ?? ""),
    ].entries()) {
      if (bit === "1") {
        const x = left + (index % 3) * 2;
        const y = Math.floor(index / 3) * 2;
        points.push(
          { x, y },
          { x: x + 1, y },
          { x, y: y + 1 },
          { x: x + 1, y: y + 1 }
        );
      }
    }
    left += 8;
  }
  const width = left - 2;
  return {
    points: points.map(({ x, y }) => ({
      x: (x - width / 2 + 0.5) * TEXT_STEP,
      y: (y - 4.5) * TEXT_STEP,
    })),
    step: TEXT_STEP,
  };
}

interface Dot extends Point {
  /** Spreads the dots' departures, 0 to 1, and the way each one turns. */
  chance: number;
  from: Point;
  to: Point;
}

/** Where a dot waits before the first glyph gathers: a wide, even scatter. */
function scattered(index: number): Point {
  const angle = index * 2.399;
  const radius = Math.sqrt(index) * 13;
  return {
    x: Math.cos(angle) * radius * 1.7,
    y: Math.sin(angle) * radius * 0.7,
  };
}

const byAngle = (a: Point, b: Point) =>
  Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x);

/**
 * Dots that travel from one glyph to the next. A change of mind midway starts
 * from wherever the dots are, so nothing ever jumps.
 */
export function createSwarm() {
  let dots: Dot[] = [];
  let glyph: Glyph = { points: [], step: ICON_STEP };
  let step = ICON_STEP;
  let fromStep = ICON_STEP;
  let started = 0;
  let burst = 0;
  /** Falling out of the bottom, on the way to `next`. */
  let next: Glyph | null = null;

  const aim = (target: Glyph, now: number, force: number) => {
    const to = target.points.toSorted(byAngle);
    const from = dots.toSorted(byAngle);
    const count = Math.max(to.length, from.length);
    if (to.length === 0) {
      dots = [];
      return;
    }
    dots = Array.from({ length: count }, (_, index) => {
      const goal = to[Math.floor((index * to.length) / count)] as Point;
      const origin =
        from.length > 0
          ? (from[Math.floor((index * from.length) / count)] as Point)
          : scattered(index);
      return {
        chance: ((index * 7919) % 97) / 97,
        from: { x: origin.x, y: origin.y },
        to: goal,
        x: origin.x,
        y: origin.y,
      };
    });
    glyph = target;
    fromStep = step;
    burst = force;
    started = now;
  };

  const place = (target: Glyph) => {
    dots = target.points.map((point) => ({
      ...point,
      chance: 0,
      from: point,
      to: point,
    }));
    glyph = target;
    ({ step } = target);
    started = Number.NEGATIVE_INFINITY;
    next = null;
  };

  const fall = (elapsed: number) => {
    const tall = GRID * ICON_STEP;
    let moving = false;
    for (const dot of dots) {
      const height = (tall / 2 - dot.from.y) / tall;
      const at = clamp(
        (elapsed / POUR_MS - height * 0.35 - dot.chance * 0.15) * 2
      );
      dot.x = dot.from.x * (1 - at * 0.35);
      dot.y = dot.from.y + at * at * 160;
      moving ||= at < 1;
    }
    return moving;
  };

  return {
    /** Moves the dots to where they are at `now`. `false` once they have arrived. */
    advance: (now: number): boolean => {
      const elapsed = now - started;
      if (next) {
        if (!fall(elapsed)) {
          aim(next, now, 0.3);
          next = null;
        }
        return true;
      }
      const progress = elapsed / MORPH_MS;
      for (const dot of dots) {
        const at = smooth(progress * 1.5 - dot.chance * 0.5);
        const away = Math.sin(at * Math.PI) * (9 + burst * 26);
        const turn = dot.chance * Math.PI * 10;
        dot.x = mix(dot.from.x, dot.to.x, at) + Math.cos(turn) * away;
        dot.y = mix(dot.from.y, dot.to.y, at) + Math.sin(turn) * away * 0.7;
      }
      step = mix(fromStep, glyph.step, smooth(progress));
      return progress < 1;
    },
    draw: (context: CanvasRenderingContext2D, center: Point) => {
      const size = step * 0.72;
      for (const { x, y } of dots) {
        context.fillRect(
          center.x + x - size / 2,
          center.y + y - size / 2,
          size,
          size
        );
      }
    },
    morph: (target: Glyph, now: number, force = 0) => {
      next = null;
      aim(target, now, force);
    },
    place,
    /** Lets the dots fall, then gathers them into `target`. */
    pour: (target: Glyph, now: number) => {
      for (const dot of dots) {
        dot.from = { x: dot.x, y: dot.y };
      }
      next = target;
      started = now;
    },
    /** Points the dots at a new number without starting over. */
    retarget: (target: Glyph, now: number) => {
      if (now - started > MORPH_MS) {
        place(target);
        return;
      }
      const to = target.points.toSorted(byAngle);
      for (const [index, dot] of dots.entries()) {
        dot.to = to[Math.floor((index * to.length) / dots.length)] ?? dot.to;
      }
      glyph = target;
    },
  };
}
