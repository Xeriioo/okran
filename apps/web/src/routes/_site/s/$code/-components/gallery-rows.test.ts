import { expect, test } from "vite-plus/test";

import { arranged, rowsOf } from "./gallery-rows";

test("every row is full and none is wider than asked", () => {
  for (let count = 1; count <= 60; count += 1) {
    for (const widest of [3, 4]) {
      const rows = rowsOf(count, widest);
      expect(rows.reduce((sum, row) => sum + row, 0)).toBe(count);
      expect(Math.max(...rows)).toBeLessThanOrEqual(widest);
      expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(1);
    }
  }
});

test("larger pictures come first", () => {
  expect(rowsOf(3)).toEqual([1, 2]);
  expect(rowsOf(5)).toEqual([2, 3]);
  expect(rowsOf(7)).toEqual([3, 4]);
  expect(rowsOf(0)).toEqual([]);
});

test("the order is kept", () => {
  expect(arranged(["a", "b", "c", "d", "e"])).toEqual([
    ["a", "b"],
    ["c", "d", "e"],
  ]);
});
