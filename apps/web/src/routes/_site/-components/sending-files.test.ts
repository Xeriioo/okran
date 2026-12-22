import { describe, expect, it } from "vite-plus/test";

import { sendingAt } from "./sending-files";

describe("sendingAt", () => {
  it("starts on the first file", () => {
    expect(sendingAt(0, 3)).toEqual({ fraction: 0, index: 0 });
  });

  it("splits the percentage between the files sent and the current one", () => {
    const { fraction, index } = sendingAt(50, 3);
    expect(index).toBe(1);
    expect(fraction).toBeCloseTo(0.5);
  });

  it("moves on when a file ends, despite rounding", () => {
    const { fraction, index } = sendingAt((1 / 3) * 100, 3);
    expect(index).toBe(1);
    expect(fraction).toBeCloseTo(0);
  });

  it("counts every file as sent at the end", () => {
    expect(sendingAt(100, 7)).toEqual({ fraction: 0, index: 7 });
  });
});
