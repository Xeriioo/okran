import { describe, expect, it } from "vite-plus/test";

import { heldFiles, pastedEntries } from "./held-files";

function dragged(types: string[], items: { kind: string; type: string }[]) {
  return { items, types } as unknown as DataTransfer;
}

function clipboard(name: string) {
  const files = [new File(["x"], name, { type: "image/png" })];
  return { files } as unknown as DataTransfer;
}

describe("heldFiles", () => {
  it("ignores dragged text", () => {
    const text = dragged(
      ["text/plain"],
      [{ kind: "string", type: "text/plain" }]
    );
    expect(heldFiles(text)).toBeNull();
  });

  it("counts the files and tells the kind of the first", () => {
    const photos = dragged(
      ["Files"],
      [
        { kind: "file", type: "image/jpeg" },
        { kind: "file", type: "video/mp4" },
      ]
    );
    expect(heldFiles(photos)).toEqual({ count: 2, mark: "image" });
  });

  it("knows there is a file when the browser lists none yet", () => {
    expect(heldFiles(dragged(["Files"], []))).toEqual({ count: 1, mark: null });
  });
});

describe("pastedEntries", () => {
  const now = new Date(2026, 11, 22, 9, 5, 7);

  it("names a screenshot by when it was pasted", () => {
    const [entry] = pastedEntries(clipboard("image.png"), now);
    expect(entry?.path).toBe("image-2026-12-22-090507.png");
    expect(entry?.file.name).toBe(entry?.path);
  });

  it("keeps the name of a copied file", () => {
    expect(pastedEntries(clipboard("plan.png"), now)[0]?.path).toBe("plan.png");
  });

  it("is empty without files", () => {
    expect(pastedEntries(null, now)).toEqual([]);
  });
});
