import type { FileEntry } from "@tessera/upload";
import { describe, expect, it } from "vite-plus/test";

import { assignItems } from "./expected-items";
import { acceptAttribute, takesFile } from "./file-types";

const entry = (name: string): FileEntry => ({
  file: new File(["x"], name),
  path: name,
});
const itemsOf = (entries: FileEntry[]) => entries.map(({ item }) => item);
const ITEMS = ["Pièce d’identité", "Proof of address", "Photo"];

describe("assignItems", () => {
  it("goes by the name first, then by what is still missing", () => {
    const files = [
      entry("scan.pdf"),
      entry("proof_of-address.pdf"),
      entry("piece d identite.jpg"),
    ];
    expect(itemsOf(assignItems(files, ITEMS, new Set()))).toEqual([
      "Photo",
      "Proof of address",
      "Pièce d’identité",
    ]);
  });

  it("leaves what is over without an item", () => {
    const files = [entry("a.pdf"), entry("b.pdf")];
    const taken = new Set(ITEMS.slice(0, 2));
    expect(itemsOf(assignItems(files, ITEMS, taken))).toEqual([
      "Photo",
      undefined,
    ]);
  });
});

describe("takesFile", () => {
  it("reads the end of the name, whatever its case", () => {
    expect(takesFile(["pdf"], "Bill.PDF")).toBe(true);
    expect(takesFile(["tar.gz"], "site.tar.gz")).toBe(true);
    expect(takesFile(["pdf"], "pdf")).toBe(false);
    expect(takesFile(["pdf"], "bill.pdf.exe")).toBe(false);
    expect(takesFile([], "anything")).toBe(true);
    expect(acceptAttribute(["pdf", "jpg"])).toBe(".pdf,.jpg");
  });
});
