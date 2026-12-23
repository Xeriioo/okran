import type { FileEntry } from "@tessera/upload";

/** Letters and digits alone, so "Proof of address" is found in "proof_of-address.pdf". */
function wordsOf(text: string): string[] {
  return text
    .normalize("NFD")
    .replaceAll(/\p{Mark}/gu, "")
    .toLowerCase()
    .split(/[^\p{Letter}\p{Number}]+/u)
    .filter(Boolean);
}

/**
 * Says which expected item each of these files is: the one its name spells out,
 * or else the first that has no file yet. Once every item has one, the rest are
 * sent along without being any of them.
 */
export function assignItems(
  entries: FileEntry[],
  items: string[],
  taken: ReadonlySet<string>
): FileEntry[] {
  const filled = new Set(taken);
  const named = entries.map((entry) => {
    const words = new Set(wordsOf(entry.file.name));
    const item = items.find((name) => {
      const wanted = wordsOf(name);
      return wanted.length > 0 && wanted.every((word) => words.has(word));
    });
    if (item) {
      filled.add(item);
    }
    return { ...entry, item };
  });
  return named.map((entry) => {
    if (entry.item) {
      return entry;
    }
    const item = items.find((name) => !filled.has(name));
    if (item) {
      filled.add(item);
    }
    return { ...entry, item };
  });
}
