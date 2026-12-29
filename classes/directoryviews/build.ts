// PURE. From the visits per day and what each directory offers today to its rankings.
import { VIEW_PERIODS, type CatalogItem, type ClosedItem, type ViewDay, type ViewDirectory, type ViewPeriod, type ViewPeriodSummary, type ViewSegmentRow, type ViewSnapshot, type ViewTop } from "./types";

export const TOP_LIMIT = 50;
const SEGMENT_ROWS = 8;
/** A share of the visits is told from these up: below, it is one advert or one curious reader. */
export const SEGMENT_MIN = { visits: 10, items: 3 } as const;

const DAY_MS = 86_400_000;
export const dayBefore = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
const montevideo = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" });
export const viewDay = (date: Date): string => montevideo.format(date);

interface Tally {
  visits: number;
  exits: number;
}

function tallies(days: readonly ViewDay[], from: string, to: string): Map<string, Tally> {
  const found = new Map<string, Tally>();
  for (const row of days) {
    if (row.day < from || row.day > to) continue;
    const tally = found.get(row.item) ?? { visits: 0, exits: 0 };
    tally.visits += row.visits;
    tally.exits += row.exits ?? 0;
    found.set(row.item, tally);
  }
  return found;
}

const sum = (values: Iterable<Tally>, key: keyof Tally): number => [...values].reduce((total, tally) => total + tally[key], 0);
const pct = (part: number, whole: number): number => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

/** What people look at more than its share of the directory, one list per trait. */
function segmentsOf(seen: ReadonlyMap<string, Tally>, catalog: ReadonlyMap<string, CatalogItem>): ViewPeriodSummary["segments"] {
  const groups = new Map<string, Map<string, ViewSegmentRow>>();
  const listedOf = new Map<string, number>();
  const visitsOf = new Map<string, number>();
  for (const item of catalog.values()) {
    const visits = seen.get(item.id)?.visits ?? 0;
    for (const [dim, [value, label]] of Object.entries(item.dims)) {
      const group = groups.get(dim) ?? new Map<string, ViewSegmentRow>();
      groups.set(dim, group);
      const row = group.get(value) ?? { value, ...(label ? { label } : {}), visits: 0, items: 0, listed: 0, visitsPct: 0, listedPct: 0 };
      row.listed += 1;
      row.visits += visits;
      row.items += visits ? 1 : 0;
      group.set(value, row);
      // Only the items that say it: an advert without its brand is not «another brand».
      listedOf.set(dim, (listedOf.get(dim) ?? 0) + 1);
      visitsOf.set(dim, (visitsOf.get(dim) ?? 0) + visits);
    }
  }
  return [...groups].flatMap(([dim, group]) => {
    const rows = [...group.values()]
      .filter(row => row.visits >= SEGMENT_MIN.visits && row.items >= SEGMENT_MIN.items)
      .sort((a, b) => b.visits - a.visits || b.listed - a.listed || a.value.localeCompare(b.value))
      .slice(0, SEGMENT_ROWS)
      .map(row => ({ ...row, visitsPct: pct(row.visits, visitsOf.get(dim)!), listedPct: pct(row.listed, listedOf.get(dim)!) }));
    // One row has nothing to be compared with.
    return rows.length > 1 ? [{ dim, rows }] : [];
  });
}

/** `known`: what the list can name, on offer or closed. The shares compare with what is on offer. */
function periodOf(days: ViewPeriod, rows: readonly ViewDay[], catalog: ReadonlyMap<string, CatalogItem>, known: ReadonlyMap<string, CatalogItem>, today: string, ownSince: string | null): ViewPeriodSummary {
  const seen = tallies(rows, dayBefore(today, days - 1), today);
  const beforeFrom = dayBefore(today, 2 * days - 1);
  // The day the counter began is a partial one, so a window counted by the site starts the next day.
  const comparable = ownSince !== null && beforeFrom > ownSince;
  const before = comparable ? tallies(rows, beforeFrom, dayBefore(today, days)) : null;
  const top = [...seen]
    .filter(([id, tally]) => tally.visits > 0 && known.has(id))
    .map(([id, tally]): ViewTop => ({ id, ...tally, before: before ? (before.get(id)?.visits ?? 0) : null }))
    .sort((a, b) => b.visits - a.visits || b.exits - a.exits || a.id.localeCompare(b.id))
    .slice(0, TOP_LIMIT);
  return {
    days,
    visits: sum(seen.values(), "visits"),
    items: [...seen.values()].filter(tally => tally.visits > 0).length,
    exits: sum(seen.values(), "exits"),
    top,
    segments: segmentsOf(seen, catalog),
  };
}

export const firstDay = (days: readonly ViewDay[]): string | null => days.reduce<string | null>((min, row) => (min === null || row.day < min ? row.day : min), null);

/** Visits → how many items have them, most visited first. */
export function scaleOf(visits: Iterable<number>): Array<[number, number]> {
  const counts = new Map<number, number>();
  for (const value of visits) if (value > 0) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[0] - a[0]);
}

/**
 * `ownSince`: the first day the site counted by itself; what is older comes from Google Analytics.
 * `closed`: the visited adverts that sold or left. They stay in the list, marked, and count nowhere as offer.
 */
export function buildSnapshot(directory: ViewDirectory, days: readonly ViewDay[], items: readonly CatalogItem[], now: Date, ownSince: string | null, closed: readonly ClosedItem[] = []): ViewSnapshot {
  const day = viewDay(now);
  const catalog = new Map(items.map(item => [item.id, item]));
  // On offer wins: an advert that came back is not a closed one, whatever its copy says.
  const known = new Map<string, CatalogItem & Partial<ClosedItem>>([...closed, ...items].map(item => [item.id, item]));
  const rows = days.filter(row => row.day <= day);
  const since = firstDay(rows);
  const periods = VIEW_PERIODS.map(period => periodOf(period, rows, catalog, known, day, ownSince));
  const named = new Set(periods.flatMap(period => period.top.map(row => row.id)));

  const longest = VIEW_PERIODS[VIEW_PERIODS.length - 1]!;
  const byDay = new Map<string, number>();
  for (const row of rows) byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.visits);
  const daily: ViewSnapshot["daily"] = [];
  for (let back = longest - 1; back >= 0; back -= 1) {
    const at = dayBefore(day, back);
    if (since !== null && at >= since) daily.push({ day: at, visits: byDay.get(at) ?? 0 });
  }

  const month = tallies(rows, dayBefore(day, 29), day);
  return {
    directory,
    generatedAt: now.toISOString(),
    day,
    since,
    ownSince,
    listed: catalog.size,
    daily,
    periods,
    rows: [...named].map(id => {
      const { dims: _dims, ...row } = known.get(id)!;
      return row;
    }),
    scale: scaleOf([...month].filter(([id]) => known.has(id)).map(([, tally]) => tally.visits)),
  };
}
