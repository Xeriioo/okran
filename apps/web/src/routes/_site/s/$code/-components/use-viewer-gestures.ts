import type { AnimationPlaybackControls, MotionValue } from "motion/react";
import { animate, useMotionValue } from "motion/react";
import { useEffect, useEffectEvent, useRef } from "react";

import { anchored, heldIn, swiped } from "./viewer-geometry";
import type { Box } from "./viewer-geometry";

const SPRING = { damping: 34, stiffness: 340, type: "spring" } as const;
const MAX_ZOOM = 5;
const TAP_ZOOM = 2.5;
const DOUBLE_TAP_MS = 300;
/** Movement under this is a tap that shook. */
const SLACK = 8;
/** Pulled down this far, the picture is put back when let go. */
const PULL_CLOSE = 110;

type Mode = "idle" | "pan" | "pinch" | "press" | "pull" | "swipe";

interface Finger {
  x: number;
  y: number;
}

export interface ViewerMotion {
  /** 1 with the viewer at rest, towards 0 as the picture is pulled away. */
  presence: MotionValue<number>;
  panX: MotionValue<number>;
  panY: MotionValue<number>;
  scale: MotionValue<number>;
  /** Where the row of files is. */
  track: MotionValue<number>;
}

/**
 * Swipe between files, pull one down to close, pinch or double tap to zoom, and
 * drag to look around. One finger does one of these at a time, decided by its
 * first few pixels. Everything follows the finger and can be caught mid-way.
 */
export function useViewerGestures({
  box,
  index,
  last,
  onClose,
  onMove,
  onTap,
  screen,
  stride,
  zoomable,
}: {
  /** Where the current picture rests. */
  box: Box | null;
  index: number;
  last: number;
  onClose: () => void;
  onMove: (index: number) => void;
  /** Takes a tap that is not the second of two, instead of what it does here. */
  onTap?: (at: Finger) => void;
  screen: { height: number; width: number };
  /** From one file to the next. */
  stride: number;
  zoomable: boolean;
}) {
  const motion: ViewerMotion = {
    panX: useMotionValue(0),
    panY: useMotionValue(0),
    presence: useMotionValue(1),
    scale: useMotionValue(1),
    track: useMotionValue(0),
  };
  const { panX, panY, presence, scale, track } = motion;
  const fingers = useRef(new Map<number, Finger>());
  const mode = useRef<Mode>("idle");
  const from = useRef({ panX: 0, panY: 0, scale: 1, spread: 1, track: 0 });
  const start = useRef({ time: 0, x: 0, y: 0 });
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const running = useRef<AnimationPlaybackControls[]>([]);

  const settle = (value: MotionValue<number>, target: number, speed = 0) => {
    running.current.push(
      animate(value, target, { ...SPRING, velocity: speed * 1000 })
    );
  };
  const halt = () => {
    for (const animation of running.current) {
      animation.stop();
    }
    running.current = [];
  };
  const rest = () => {
    settle(panX, 0);
    settle(panY, 0);
    settle(scale, 1);
    settle(presence, 1);
  };

  // The row slides to the file asked for, wherever it was. It jumps when the
  // window changes size, since nothing moved then.
  const before = useRef({ index, stride: 0 });
  const arrive = useEffectEvent((place: number, step: number) => {
    if (before.current.stride !== step) {
      halt();
      track.jump(-place * step);
    } else if (before.current.index !== place) {
      settle(track, -place * step);
      panX.jump(0);
      panY.jump(0);
      scale.jump(1);
    }
    before.current = { index: place, stride: step };
  });
  useEffect(() => {
    arrive(index, stride);
  }, [index, stride]);

  /** Relative to the middle of the picture at rest. */
  const inPicture = ({ x, y }: Finger): Finger => ({
    x: x - (box ? box.left + box.width / 2 : 0),
    y: y - (box ? box.top + box.height / 2 : 0),
  });

  const zoomTo = (target: number, at: Finger, now: boolean) => {
    if (!box) {
      return;
    }
    const point = inPicture(at);
    const next = Math.min(MAX_ZOOM, Math.max(1, target));
    const x = heldIn(
      anchored(panX.get(), point.x, scale.get(), next),
      box.width,
      next,
      screen.width
    );
    const y = heldIn(
      anchored(panY.get(), point.y, scale.get(), next),
      box.height,
      next,
      screen.height
    );
    if (now) {
      panX.set(x);
      panY.set(y);
      scale.set(next);
      return;
    }
    settle(panX, x);
    settle(panY, y);
    settle(scale, next);
  };

  const remember = () => {
    const [first, second] = [...fingers.current.values()];
    from.current = {
      panX: panX.get(),
      panY: panY.get(),
      scale: scale.get(),
      spread:
        first && second
          ? Math.hypot(first.x - second.x, first.y - second.y) || 1
          : 1,
      track: track.get(),
    };
    if (first) {
      start.current = { time: performance.now(), x: first.x, y: first.y };
    }
  };

  const handleDown = (event: React.PointerEvent) => {
    const owned =
      event.target instanceof Element &&
      event.target.closest("[data-viewer-own], button, a");
    if (owned || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    halt();
    fingers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    event.currentTarget.setPointerCapture(event.pointerId);
    remember();
    mode.current = fingers.current.size > 1 && zoomable ? "pinch" : "press";
  };

  const pinch = () => {
    const [first, second] = [...fingers.current.values()];
    if (!(first && second)) {
      return;
    }
    const spread = Math.hypot(first.x - second.x, first.y - second.y);
    zoomTo(
      from.current.scale * (spread / from.current.spread),
      { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      true
    );
  };

  const handleMove = (event: React.PointerEvent) => {
    if (!fingers.current.has(event.pointerId)) {
      return;
    }
    fingers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (mode.current === "pinch") {
      pinch();
      return;
    }
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    if (mode.current === "press" && Math.hypot(dx, dy) > SLACK) {
      if (scale.get() > 1.01) {
        mode.current = "pan";
      } else if (Math.abs(dx) > Math.abs(dy)) {
        mode.current = "swipe";
      } else {
        mode.current = zoomable ? "pull" : "idle";
      }
    }
    if (mode.current === "pan" && box) {
      const zoom = scale.get();
      panX.set(heldIn(from.current.panX + dx, box.width, zoom, screen.width));
      panY.set(heldIn(from.current.panY + dy, box.height, zoom, screen.height));
    } else if (mode.current === "swipe") {
      // Heavier past the ends, where there is nothing to come to
      const beyond = (index === 0 && dx > 0) || (index === last && dx < 0);
      track.set(from.current.track + dx * (beyond ? 0.3 : 1));
    } else if (mode.current === "pull") {
      const away = Math.min(1, Math.abs(dy) / 420);
      panX.set(dx);
      panY.set(dy);
      scale.set(1 - away * 0.25);
      presence.set(1 - away);
    }
  };

  const tap = (event: React.PointerEvent) => {
    const at = { x: event.clientX, y: event.clientY };
    const now = performance.now();
    const again =
      now - lastTap.current.time < DOUBLE_TAP_MS &&
      Math.hypot(at.x - lastTap.current.x, at.y - lastTap.current.y) < 40;
    lastTap.current = again ? { time: 0, x: 0, y: 0 } : { time: now, ...at };
    if (again && zoomable) {
      zoomTo(scale.get() > 1.01 ? 1 : TAP_ZOOM, at, false);
      return;
    }
    if (onTap) {
      onTap(at);
      return;
    }
    const outside =
      box !== null &&
      (at.x < box.left ||
        at.x > box.left + box.width ||
        at.y < box.top ||
        at.y > box.top + box.height);
    if (outside && event.pointerType === "mouse" && scale.get() <= 1.01) {
      onClose();
    }
  };

  const release = (event: React.PointerEvent) => {
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    const time = Math.max(1, performance.now() - start.current.time);
    if (mode.current === "press") {
      tap(event);
    } else if (mode.current === "swipe") {
      const next = Math.min(
        last,
        Math.max(0, index + swiped(dx, dx / time, screen.width))
      );
      if (next === index) {
        settle(track, -index * stride, dx / time);
      } else {
        onMove(next);
      }
    } else if (mode.current === "pull") {
      if (Math.abs(dy) > PULL_CLOSE || Math.abs(dy) / time > 0.7) {
        onClose();
      } else {
        rest();
      }
    } else if (mode.current === "pinch" && scale.get() < 1.1) {
      rest();
    }
  };

  const handleUp = (event: React.PointerEvent) => {
    if (!fingers.current.delete(event.pointerId)) {
      return;
    }
    if (event.type === "pointercancel") {
      // The browser took the gesture, to scroll a document
      settle(track, -index * stride);
      rest();
      mode.current = "idle";
      return;
    }
    release(event);
    // The finger left after a pinch goes on as a drag of its own
    mode.current = fingers.current.size > 0 ? "press" : "idle";
    remember();
  };

  /** Trackpads report a pinch as a wheel with Ctrl held. */
  const handleWheel = (event: WheelEvent) => {
    if (event.ctrlKey) {
      event.preventDefault();
      if (zoomable) {
        halt();
        zoomTo(
          scale.get() * Math.exp(-event.deltaY / 120),
          { x: event.clientX, y: event.clientY },
          true
        );
      }
    }
  };

  return {
    handlers: {
      onMouseDown: (event: React.MouseEvent) => {
        // What was tapped is given the keyboard elsewhere: it must not come back here
        if (onTap) {
          event.preventDefault();
        }
      },
      onPointerCancel: handleUp,
      onPointerDown: handleDown,
      onPointerMove: handleMove,
      onPointerUp: handleUp,
    },
    motion,
    onWheel: handleWheel,
  };
}
