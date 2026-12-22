/** What the server takes: `[a-z0-9]` with single hyphens inside. */
export const ALIAS_MIN = 3;
export const ALIAS_MAX = 48;

/**
 * What was typed as the end of a link: "Été à Crozon" becomes `ete-a-crozon`.
 * A last hyphen stays, since the next letter may be on its way.
 */
export function aliasFrom(typed: string): string {
  return typed
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae")
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replace(/^-/u, "")
    .slice(0, ALIAS_MAX);
}
