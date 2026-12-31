// The board right after midnight in Uruguay.
//
// Rates are stored by day, and the first sync of a day writes one house at a time. Measured on
// 2026-12-31: no row until 00:00:18 and the last house at 00:01:33. Until then "today's rates" were
// a 404 (every /casa/<house> page answered 503, CAMBIO-URUGUAY-BACKEND-4C) and then a board with a
// few houses, whose "best price" was the best of those few.

export interface BoardRow {
  origin: string;
  code: string;
  type?: string | null;
}

/** Two syncs of five minutes. After that, a house without a row today has no price today. */
export const DAY_CHANGE_MS = 10 * 60_000;

const keyOf = (row: BoardRow): string => `${row.origin}|${row.code}|${row.type || ""}`;

export const inDayChange = (now: Date, startOfToday: Date): boolean => {
  const elapsed = now.getTime() - startOfToday.getTime();
  return elapsed >= 0 && elapsed < DAY_CHANGE_MS;
};

/** Today's rows, plus the last ones of yesterday for each quote not read yet. Each row keeps its own `date`. */
export function boardAtDayChange<T extends BoardRow>(today: readonly T[], yesterday: readonly T[]): T[] {
  const read = new Set(today.map(keyOf));
  return [...today, ...yesterday.filter((row) => !read.has(keyOf(row)))];
}
