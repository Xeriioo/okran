import { describe, expect, it } from "vite-plus/test";

import type { Comment } from "@/lib/api/review";

import { openIn, threadsOf } from "./threads";

function comment(id: string, more: Partial<Comment> = {}): Comment {
  return {
    author: "Camille",
    body: "Closer to the edge",
    by_owner: false,
    created_at: "2026-12-23T08:00:00Z",
    id,
    mine: false,
    resolved: false,
    ...more,
  };
}

describe("threadsOf", () => {
  it("keeps an answer with the comment it answers", () => {
    const threads = threadsOf([
      comment("a"),
      comment("b"),
      comment("c", { parent: "a" }),
    ]);
    expect(threads.map(({ comment: { id } }) => id)).toEqual(["a", "b"]);
    expect(threads[0]?.answers.map(({ id }) => id)).toEqual(["c"]);
  });

  it("numbers the places pointed at, file by file", () => {
    const threads = threadsOf([
      comment("a", { file: "one", x: 0, y: 0 }),
      comment("b", { file: "one" }),
      comment("c", { file: "two", x: 0.5, y: 0.5 }),
      comment("d", { file: "one", resolved: true, x: 1, y: 1 }),
      // Its file was replaced, so there is nothing left to pin it to
      comment("e", { filename: "old.png", x: 0.2, y: 0.2 }),
    ]);
    expect(threads.map(({ number }) => number)).toEqual([
      1,
      undefined,
      1,
      2,
      undefined,
    ]);
  });
});

describe("openIn", () => {
  it("leaves out what is settled and other files", () => {
    const threads = threadsOf([
      comment("a", { file: "one" }),
      comment("b", { file: "one", resolved: true }),
      comment("c", { file: "two" }),
      comment("d"),
    ]);
    expect(openIn(threads, "one")).toHaveLength(1);
    expect(openIn(threads)).toHaveLength(3);
  });
});
