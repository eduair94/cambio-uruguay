// When each Marketplace item was published. Facebook states it in every search card and item page,
// and until 2026-12-24 every reader but autos and computadoras threw it away. How long an advert has
// been up says a lot about it (a price nobody took in eleven weeks), so all the readers leave it here
// and the quick view and the fichas of every directory read it from one place.
import { appDbConfigured } from "../appdb";
import { FbItemDateModel } from "../models/FbItemDate";

const DAY = 86_400_000;
/** A known date is written again only to keep it alive, long before the TTL (90 days) takes it. */
const RENEW_AFTER_DAYS = 20;
const CHUNK = 5_000;

export interface DatedItem {
  id: string;
  createdAt?: string | null;
}

export interface KnownDate {
  id: string;
  publishedAt: string;
  seenAt: Date;
}

/**
 * Which of the dates just read have to be written: the unknown, the changed and the ones about to age
 * out. With `stored` the dates come from an old reading, not from today's: they fill what is missing
 * and never replace a newer one.
 */
export function datesToWrite(read: readonly DatedItem[], known: ReadonlyMap<string, KnownDate>, now: Date, stored = false): KnownDate[] {
  const out = new Map<string, KnownDate>();
  const renewBefore = now.getTime() - RENEW_AFTER_DAYS * DAY;
  for (const { id, createdAt } of read) {
    // A date in the future is a clock error somewhere, never a publication date.
    if (!id || !createdAt || !(Date.parse(createdAt) <= now.getTime() + DAY)) continue;
    const before = known.get(id);
    if (stored && before) continue;
    if (before && before.publishedAt === createdAt && before.seenAt.getTime() > renewBefore) continue;
    out.set(id, { id, publishedAt: createdAt, seenAt: now });
  }
  return [...out.values()];
}

/**
 * Leaves the dates a reader saw. It reads what is stored first and writes only the difference, never
 * throws (a directory must not break because of this) and does nothing in a `--dry-run` or without
 * the app's database.
 */
export async function recordFacebookDates(read: readonly DatedItem[], { now = new Date(), stored = false } = {}): Promise<number> {
  const startedAt = Date.now();
  const dated = read.filter(item => item.createdAt);
  if (!dated.length || !appDbConfigured() || process.argv.includes("--dry-run")) return 0;
  try {
    let written = 0;
    for (let index = 0; index < dated.length; index += CHUNK) {
      const slice = dated.slice(index, index + CHUNK);
      const rows = (await FbItemDateModel.find({ id: { $in: slice.map(item => item.id) } }, { _id: 0, id: 1, publishedAt: 1, seenAt: 1 })
        .maxTimeMS(30_000)
        .lean()) as unknown as KnownDate[];
      const writes = datesToWrite(slice, new Map(rows.map(row => [row.id, row])), now, stored);
      if (!writes.length) continue;
      await FbItemDateModel.bulkWrite(
        writes.map(({ id, publishedAt, seenAt }) => ({ updateOne: { filter: { id }, update: { $set: { publishedAt, seenAt } }, upsert: true } })),
        { ordered: false },
      );
      written += writes.length;
    }
    if (written) console.log(`[fb-dates] ${written} fechas de publicación guardadas de ${dated.length} avisos vistos, ${Date.now() - startedAt} ms`);
    return written;
  } catch (error) {
    // Only the error class: a driver message can carry the connection string.
    console.log(`[fb-dates] no se pudieron guardar las fechas: ${String((error as Error)?.name || "Error")}`);
    return 0;
  }
}
