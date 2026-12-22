import { describe, expect, it } from "vite-plus/test";

import { ALIAS_MAX, aliasFrom } from "./share-alias";

describe("aliasFrom", () => {
  it("turns words into the end of a link", () => {
    expect(aliasFrom("Été à Crozon")).toBe("ete-a-crozon");
    expect(aliasFrom("Cœur & Âme, 2026")).toBe("coeur-ame-2026");
  });

  it("keeps the hyphen of a word still being typed", () => {
    expect(aliasFrom("photos ")).toBe("photos-");
    expect(aliasFrom("  photos")).toBe("photos");
  });

  it("stays within what the server takes", () => {
    expect(aliasFrom("a".repeat(80))).toHaveLength(ALIAS_MAX);
  });
});
