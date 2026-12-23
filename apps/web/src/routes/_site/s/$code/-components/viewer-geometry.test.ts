import { expect, test } from "vite-plus/test";

import { anchored, fitted, heldIn, pointIn, swiped } from "./viewer-geometry";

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

test("a place on a picture stays the same place once zoomed and moved", () => {
  const box = { height: 200, left: 100, top: 50, width: 400 };
  const still = { panX: 0, panY: 0, scale: 1 };
  expect(pointIn(box, { x: 200, y: 100 }, still)).toEqual({ x: 0.25, y: 0.25 });
  expect(pointIn(box, { x: 90, y: 100 }, still)).toBeNull();
  expect(
    pointIn(box, { x: 110, y: 70 }, { panX: 10, panY: 20, scale: 2 })
  ).toEqual({ x: 0.25, y: 0.25 });
});
