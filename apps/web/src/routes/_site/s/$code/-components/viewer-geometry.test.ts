import { expect, test } from "vite-plus/test";

import { anchored, fitted, heldIn, swiped } from "./viewer-geometry";

const room = { height: 600, left: 0, top: 50, width: 400 };

test("a wide picture takes the width, a tall one the height", () => {
  expect(fitted(2, room)).toEqual({
    height: 200,
    left: 0,
    top: 250,
    width: 400,
  });
  expect(fitted(0.5, room)).toEqual({
    height: 600,
    left: 50,
    top: 50,
    width: 300,
  });
});

test("a zoomed picture stops at its edges, and does not move while it fits", () => {
  expect(heldIn(500, 400, 2, 400)).toBe(200);
  expect(heldIn(-500, 400, 2, 400)).toBe(-200);
  expect(heldIn(30, 400, 2, 400)).toBe(30);
  expect(heldIn(30, 100, 2, 400)).toBeCloseTo(0);
});

test("the point under the fingers stays there", () => {
  const offset = anchored(0, 80, 1, 2);
  // The same spot of the picture, before and after
  expect((80 - offset) / 2).toBe(80);
});

test("a swipe needs distance or speed, both the same way", () => {
  expect(swiped(-120, 0, 400)).toBe(1);
  expect(swiped(120, 0, 400)).toBe(-1);
  expect(swiped(-30, -0.8, 400)).toBe(1);
  expect(swiped(-30, 0.8, 400)).toBe(0);
  expect(swiped(-30, 0, 400)).toBe(0);
});
