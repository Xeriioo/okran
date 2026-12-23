import * as z from "zod/mini";

/**
 * What reads a page's address runs before any page is loaded, so it all sits in
 * the entry script and uses `zod/mini`. Forms load with their page and use `zod`.
 */

/** `schema`, or `value` when the address holds something it refuses. */
export function orElse<T extends z.ZodMiniType>(schema: T, value: z.output<T>) {
  // oxlint-disable-next-line promise/prefer-await-to-then, promise/valid-params -- zod's catch, not a Promise's
  return z.catch(schema, value);
}

/** Left out, or not understood, is the same: a bad value drops itself, not the page. */
export function lenient<T extends z.ZodMiniType>(schema: T) {
  return orElse(z.optional(schema), undefined);
}

/** A list's page: from 1, and 1 for anything that is not one. */
export const pageNumber = orElse(
  z.coerce.number().check(z.gte(1), z.multipleOf(1)),
  1
);
