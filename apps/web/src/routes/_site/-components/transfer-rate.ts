import type { FileEntry } from "@tessera/upload";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { sendingAt } from "./sending-at";

/** The speed is averaged over this long, so it does not jump with every packet. */
const WINDOW_MS = 6000;
/** Too soon to say anything before this. */
const SETTLE_MS = 2000;

export interface Sample {
  bytes: number;
  time: number;
}

export interface TransferRate {
  bytesPerSecond: number;
  secondsLeft: number;
}

/** Bytes sent so far, from the overall percentage: each file weighs the same in it. */
export function bytesSent(progress: number, sizes: number[]): number {
  const { fraction, index } = sendingAt(progress, sizes.length);
  const done = sizes.slice(0, index).reduce((sum, size) => sum + size, 0);
  return done + (sizes[index] ?? 0) * fraction;
}

/** The speed over the last samples and the time left at it, or `null` when it is too soon or nothing moves. */
export function rateOf(
  samples: Sample[],
  total: number,
  now: number
): TransferRate | null {
  const [first] = samples;
  const last = samples.at(-1);
  if (!(first && last) || now - first.time < SETTLE_MS) {
    return null;
  }
  // Up to now, not to the last sample, so a stall slows it down
  const bytesPerSecond =
    ((last.bytes - first.bytes) / (now - first.time)) * 1000;
  if (bytesPerSecond < 1) {
    return null;
  }
  return { bytesPerSecond, secondsLeft: (total - last.bytes) / bytesPerSecond };
}

/** How fast the files are going and how long is left, refreshed every second. */
export function useTransferRate(
  progress: number,
  files: FileEntry[],
  active: boolean
): TransferRate | null {
  const samples = useRef<Sample[]>([]);
  const [rate, setRate] = useState<TransferRate | null>(null);

  const measure = useEffectEvent(() => {
    const now = performance.now();
    const sizes = files.map(({ file }) => file.size);
    const kept = samples.current.filter(({ time }) => now - time < WINDOW_MS);
    samples.current = [
      ...kept,
      { bytes: bytesSent(progress, sizes), time: now },
    ];
    const total = sizes.reduce((sum, size) => sum + size, 0);
    setRate(rateOf(samples.current, total, now));
  });

  useEffect(() => {
    if (!active) {
      return;
    }
    samples.current = [];
    measure();
    const timer = setInterval(measure, 1000);
    return () => {
      clearInterval(timer);
      setRate(null);
    };
  }, [active]);

  return rate;
}
