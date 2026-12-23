import { createLoop, fitCanvas } from "@okran/ui/lib/dots/canvas";
import { createSwarm, iconGlyph, numberGlyph } from "@okran/ui/lib/dots/glyph";
import type { Glyph } from "@okran/ui/lib/dots/glyph";
import { cn } from "@okran/ui/lib/utils";
import type { Icon } from "@tabler/icons-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

interface Shown {
  icon: Icon;
  /** Digits, with or without "%", shown in place of the icon. */
  label?: string;
  motion?: "burst" | "morph" | "pour";
  tone?: "success";
}

/**
 * An icon, or a number, drawn in dots that regroup when it changes: `burst`
 * scatters them on the way, `pour` lets them fall out of the bottom first.
 *
 * The icon itself is always in the page, unseen: its paths are what the dots
 * trace, so any Tabler icon works.
 */
export function DotGlyph({
  className,
  icon: Mark,
  label,
  motion = "morph",
  tone,
}: Shown & { className?: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createEngine> | null>(null);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!(canvas && box)) {
      return;
    }
    const current = createEngine(canvas, box);
    engine.current = current;
    return () => {
      current.stop();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.show({ icon: Mark, label, motion, tone }, reduced);
  }, [Mark, label, motion, reduced, tone]);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block h-21 w-24",
        tone === "success" && "text-success",
        className
      )}
      ref={boxRef}
    >
      <Mark className="invisible absolute" />
      {/* Larger than its place, for the dots on their way in and out */}
      <canvas
        className="pointer-events-none absolute -top-12 left-1/2 h-72 w-104 max-w-none -translate-x-1/2"
        ref={canvasRef}
      />
    </span>
  );
}

/** From the canvas's top to the middle of the glyph: the overhang and half its box. */
const CENTER_Y = 48 + 42;

function createEngine(canvas: HTMLCanvasElement, box: HTMLElement) {
  const context = canvas.getContext("2d");
  const swarm = createSwarm();
  let shown: Shown | null = null;

  const loop = createLoop(canvas, (now) => {
    if (!context) {
      return false;
    }
    const moving = swarm.advance(now);
    const { height, width } = fitCanvas(canvas, context);
    context.clearRect(0, 0, width, height);
    context.fillStyle = getComputedStyle(canvas).color;
    swarm.draw(context, { x: width / 2, y: CENTER_Y });
    return moving;
  });

  const trace = (): Glyph =>
    iconGlyph(
      [...box.querySelectorAll("path")].map(
        (path) => path.getAttribute("d") ?? ""
      )
    );

  return {
    /** Draws what is in the box now, on its way from what was there before. */
    show: (next: Shown, reduced: boolean) => {
      const before = shown;
      shown = next;
      loop.wake();
      if (before?.icon === next.icon && before.label === next.label) {
        return;
      }
      const glyph = next.label ? numberGlyph(next.label) : trace();
      const now = performance.now();
      if (reduced) {
        swarm.place(glyph);
      } else if (before?.label && next.label) {
        swarm.retarget(glyph, now);
      } else if (before && next.motion === "pour") {
        swarm.pour(glyph, now);
      } else {
        swarm.morph(glyph, now, next.motion === "burst" ? 1 : 0);
      }
    },
    stop: loop.stop,
  };
}
