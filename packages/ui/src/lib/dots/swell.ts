/**
 * What happens on a page, for the sea behind it. The two are far apart in the
 * tree and neither needs the other, so this goes through events rather than
 * props or context.
 */
export type SeaEvent =
  /** Something landed or left: a wave runs out from the panel. */
  | { type: "splash" }
  /** How rough the sea is for now, from 0, calm, to 1. */
  | { type: "stir"; amount: number };

const listeners = new Set<(event: SeaEvent) => void>();

export function onSea(listener: (event: SeaEvent) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function disturbSea(event: SeaEvent) {
  for (const listener of listeners) {
    listener(event);
  }
}
