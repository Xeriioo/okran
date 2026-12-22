/** The most pictures side by side. */
const WIDEST = 4;

/**
 * How many pictures go on each row, so that every row is full whatever their
 * number: no hole at the end. The rows with fewer, larger pictures come first.
 */
export function rowsOf(count: number, widest = WIDEST): number[] {
  if (count === 3) {
    return [1, 2];
  }
  if (count <= 2) {
    return count > 0 ? [count] : [];
  }
  if (count === 4) {
    return [2, 2];
  }
  const rows = Math.ceil(count / widest);
  const each = Math.floor(count / rows);
  const larger = count - each * rows;
  return Array.from({ length: rows }, (_, row) =>
    row < rows - larger ? each : each + 1
  );
}

/** The same rows, holding what goes on them. */
export function arranged<T>(items: T[], widest?: number): T[][] {
  let from = 0;
  return rowsOf(items.length, widest).map((length) => {
    const row = items.slice(from, from + length);
    from += length;
    return row;
  });
}
