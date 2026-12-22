/**
 * Where the upload stands, from its overall percentage. Files go one at a time
 * and each weighs the same in it, so the whole part is the number of files
 * sent and the remainder is how far the current one is.
 */
export function sendingAt(progress: number, count: number) {
  const position = (Math.min(Math.max(progress, 0), 100) / 100) * count;
  // The last file's 100% can land a hair under a whole number
  const index = Math.floor(position + 1e-6);
  return { fraction: Math.max(0, position - index), index };
}
