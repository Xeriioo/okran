import { describe, expect, it } from "vite-plus/test";

import { byteTicks } from "./trend-series";

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

describe("byteTicks", () => {
  it("rounds in binary units and covers the highest value", () => {
    expect(byteTicks(3.3 * GIB)).toEqual([0, GIB, 2 * GIB, 3 * GIB, 4 * GIB]);
    expect(byteTicks(90 * MIB)).toEqual(
      [0, 20, 40, 60, 80, 100].map((value) => value * MIB)
    );
  });

  it("keeps a usable axis when nothing is stored", () => {
    expect(byteTicks(0)).toEqual([0, 1]);
  });

  it("moves to the next unit instead of thousands of the smaller one", () => {
    expect(byteTicks(4 * GIB).at(1)).toBe(GIB);
  });
});
