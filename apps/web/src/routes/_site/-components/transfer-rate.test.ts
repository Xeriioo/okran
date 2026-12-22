import { describe, expect, it } from "vite-plus/test";

import { bytesSent, rateOf } from "./transfer-rate";

describe("bytesSent", () => {
  it("weighs each file by its own size, not by its share of the percentage", () => {
    // Halfway through the second of two files
    expect(bytesSent(75, [100, 1000])).toBeCloseTo(600);
  });

  it("is everything at the end", () => {
    expect(bytesSent(100, [100, 1000])).toBe(1100);
  });
});

describe("rateOf", () => {
  it("says nothing before the speed has settled", () => {
    expect(rateOf([{ bytes: 0, time: 0 }], 1000, 500)).toBeNull();
  });

  it("gives the speed and the time left at it", () => {
    const samples = [
      { bytes: 0, time: 0 },
      { bytes: 400, time: 4000 },
    ];
    expect(rateOf(samples, 1000, 4000)).toEqual({
      bytesPerSecond: 100,
      secondsLeft: 6,
    });
  });

  it("says nothing when nothing moves", () => {
    const samples = [
      { bytes: 400, time: 0 },
      { bytes: 400, time: 4000 },
    ];
    expect(rateOf(samples, 1000, 4000)).toBeNull();
  });
});
