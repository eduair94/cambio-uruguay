import { readAnalytics, seedDays } from "./analytics";
import { buildSnapshot, dayBefore, firstDay, viewDay } from "./build";
import { readCatalog, readClosed, withCopiedPhotos } from "./sources";
import { ensureIndexes, pruneDays, readDays, readMeta, saveMeta, saveSnapshot, storedSnapshot, writeSeed } from "./store";
import { VIEW_DIRECTORIES, type CatalogItem, type ClosedItem, type ViewDay, type ViewDirectory } from "./types";

/** Google Analytics takes a couple of days to close a day: the first days it is read again. */
const SEED_SETTLES_DAYS = 4;
const SEED_EVERY_MS = 20 * 3_600_000;
const SEED_DAYS = 90;
/** Two windows of 90 days. */
const HISTORY_DAYS = 180;
const KEEP_SPARE_DAYS = 20;

export function seedDue(meta: { ownSince?: string; seededAt?: string }, now: Date): boolean {
  if (!meta.seededAt) return true;
  if (!meta.ownSince || viewDay(now) > dayBefore(meta.ownSince, -SEED_SETTLES_DAYS)) return false;
  return now.getTime() - Date.parse(meta.seededAt) >= SEED_EVERY_MS;
}

const THIN_TRUSTED_MS = 3 * 86_400_000;
/**
 * A catalog that comes back at less than half is a read that failed, not a directory that emptied. After
 * three days saying the same, it is what there is.
 */
export const looksThin = (listed: number, stored: { listed: number; generatedAt: string } | null, now: Date): boolean =>
  !!stored && stored.listed >= 50 && listed < stored.listed * 0.5 && now.getTime() - Date.parse(stored.generatedAt) < THIN_TRUSTED_MS;

export interface RunResult {
  directory: ViewDirectory;
  listed: number;
  /** Adverts in the list that are no longer on offer. */
  closed: number;
  visits: number;
  top: number;
  written: boolean;
  reason?: string;
}

export async function runDirectoryViews(now: Date, options: { dryRun: boolean }): Promise<{ results: RunResult[]; seeded: number | null }> {
  const { dryRun } = options;
  if (!dryRun) await ensureIndexes();
  const today = viewDay(now);
  const from = dayBefore(today, HISTORY_DAYS);
  const [meta, counted] = await Promise.all([readMeta(), readDays(from)]);
  // The first run after the counter went live writes it down, and it never moves again.
  const ownSince = meta.ownSince ?? firstDay(counted.filter(row => row.src !== "ga4")) ?? today;

  // Without its catalog a directory keeps what it had; the others go on.
  const catalogs = new Map<ViewDirectory, CatalogItem[]>();
  const failed = new Map<ViewDirectory, string>();
  for (const directory of VIEW_DIRECTORIES) {
    try {
      catalogs.set(directory, await readCatalog(directory, now));
    } catch (error) {
      // Only the class: a driver error can carry the connection string.
      failed.set(directory, String((error as Error)?.name || "Error"));
    }
  }

  let seed: ViewDay[] | null = null;
  if (seedDue(meta, now)) {
    try {
      const live = new Map([...catalogs].map(([directory, items]) => [directory, new Set(items.map(item => item.id))] as const));
      seed = seedDays(await readAnalytics(dayBefore(ownSince, SEED_DAYS), dayBefore(ownSince, 1)), ownSince, live);
      if (!dryRun) {
        await writeSeed(seed);
        await saveMeta({ ownSince, seededAt: now.toISOString() });
      }
    } catch (error) {
      // The rankings go out with what the site counted; the next run asks again.
      console.warn("[directory-views] Google Analytics no contestó:", String((error as Error)?.name || "Error"));
    }
  }

  const days = seed ? [...counted.filter(row => row.src !== "ga4"), ...seed] : counted;
  const byDirectory = new Map<string, ViewDay[]>();
  for (const row of days) {
    const list = byDirectory.get(row.directory);
    if (list) list.push(row);
    else byDirectory.set(row.directory, [row]);
  }

  const results: RunResult[] = [];
  for (const directory of VIEW_DIRECTORIES) {
    const items = catalogs.get(directory);
    if (!items) {
      results.push({ directory, listed: 0, closed: 0, visits: 0, top: 0, written: false, reason: failed.get(directory) });
      continue;
    }
    const visits = byDirectory.get(directory) ?? [];
    const onOffer = new Set(items.map(item => item.id));
    let closed: ClosedItem[];
    try {
      closed = await readClosed(directory, [...new Set(visits.map(row => row.item))].filter(id => !onOffer.has(id)));
    } catch (error) {
      // Without the copies the sold ones would leave the list for an hour: what is published stays.
      results.push({ directory, listed: items.length, closed: 0, visits: 0, top: 0, written: false, reason: `cerrados sin leer: ${String((error as Error)?.name || "Error")}` });
      continue;
    }
    const snapshot = buildSnapshot(directory, visits, items, now, ownSince, closed);
    const last = snapshot.periods[snapshot.periods.length - 1]!;
    const thin = looksThin(items.length, await storedSnapshot(directory), now);
    results.push({ directory, listed: items.length, closed: snapshot.rows.filter(row => row.closed).length, visits: last.visits, top: last.top.length, written: !dryRun && !thin, ...(thin ? { reason: "catálogo a menos de la mitad" } : {}) });
    if (dryRun || thin) continue;
    await saveSnapshot({ ...snapshot, rows: await withCopiedPhotos(snapshot.rows) });
  }
  if (!dryRun && results.some(result => result.written)) {
    await saveMeta({ ownSince, generatedAt: now.toISOString() });
    await pruneDays(dayBefore(today, HISTORY_DAYS + KEEP_SPARE_DAYS));
  }
  return { results, seeded: seed?.length ?? null };
}
