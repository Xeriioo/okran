export interface Box {
  height: number;
  left: number;
  top: number;
  width: number;
}

/** The largest box of this shape that fits in `room`, in the middle of it. */
export function fitted(aspect: number, room: Box): Box {
  const width = Math.min(room.width, room.height * aspect);
  const height = width / aspect;
  return {
    height,
    left: room.left + (room.width - width) / 2,
    top: room.top + (room.height - height) / 2,
    width,
  };
}

/**
 * How far a zoomed picture may be moved, so its edge never comes further in
 * than the edge of the screen. No play at all while it still fits.
 */
export function heldIn(
  offset: number,
  size: number,
  scale: number,
  screen: number
): number {
  const play = Math.max(0, (size * scale - screen) / 2);
  return Math.min(play, Math.max(-play, offset));
}

/** Moves the offset so the point under the fingers stays under them as the scale changes. */
export function anchored(
  offset: number,
  point: number,
  from: number,
  to: number
): number {
  return point - ((point - offset) * to) / from;
}

/** Where on the picture a place of the screen is, in shares of its size. `null` beside it. */
export function pointIn(
  box: Box,
  at: { x: number; y: number },
  moved: { panX: number; panY: number; scale: number }
): { x: number; y: number } | null {
  const middle = {
    x: box.left + box.width / 2 + moved.panX,
    y: box.top + box.height / 2 + moved.panY,
  };
  const x = (at.x - middle.x) / (box.width * moved.scale) + 0.5;
  const y = (at.y - middle.y) / (box.height * moved.scale) + 0.5;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

const SWIPE_SHARE = 0.22;
/** Pixels per millisecond. */
const FLICK = 0.45;

/** Where a swipe leads: the next one, the one before, or nowhere. */
export function swiped(distance: number, speed: number, width: number): number {
  const flicked = Math.abs(speed) > FLICK && speed * distance > 0;
  if (!flicked && Math.abs(distance) < width * SWIPE_SHARE) {
    return 0;
  }
  return distance < 0 ? 1 : -1;
}
