// Which item pages the photo job reads this run, and which stored photos it may delete. Pure.
//
// Every page read is spent on a logged-in Facebook session that four other jobs also use, so the
// order is by usefulness:
//   1. an item a visitor opened in the quick view in the last week (the app writes `requestedAt`),
//      as long as a directory still publishes it: a request alone is not a reason (anyone can ask
//      for any id);
//   2. never-read items, the small directories first (tier), newest first;
//   3. a re-read, oldest first, once a month: the seller may have changed the photos.
// A failed read waits 1, 3 and 7 days, then a month; a sold or removed item is never read again.
import type { FbItemPhotoDocument, ListedItem } from "./types";

export const FB_PHOTOS_REREAD_DAYS = 30;
/** How long a visitor's request moves an item to the front of the queue. */
export const FB_PHOTOS_REQUEST_DAYS = 7;
/** Photos of an item no directory publishes any more are kept this long, then deleted. */
export const FB_PHOTOS_KEEP_UNLISTED_DAYS = 14;

/** Days to wait after the n-th failed read in a row (n ≥ 1). */
export function retryDelayDays(failures: number): number {
  return [1, 3, 7][failures - 1] ?? 30;
}

// `state`/`stateSince` are optional: documents read before the state was recorded do not have them.
export type QueueDoc = Pick<FbItemPhotoDocument, "id" | "readAt" | "found" | "gone" | "nextTryAt" | "requestedAt"> &
  Partial<Pick<FbItemPhotoDocument, "state" | "stateSince">>;

const days = (now: Date, iso: string | null): number => (iso ? (now.getTime() - Date.parse(iso)) / 86_400_000 : Infinity);

type Due = "new" | "retry" | "reread" | null;

function dueOf(doc: QueueDoc | undefined, now: Date): Due {
  if (!doc) return "new";
  if (doc.gone) return null;
  if (doc.nextTryAt && Date.parse(doc.nextTryAt) > now.getTime()) return null;
  if (!doc.readAt) return "new";
  if (!doc.found) return "retry";
  return days(now, doc.readAt) >= FB_PHOTOS_REREAD_DAYS ? "reread" : null;
}

export function selectTargets(
  listed: ReadonlyMap<string, ListedItem>,
  docs: ReadonlyMap<string, QueueDoc>,
  now: Date,
  max: number,
): string[] {
  const requested: Array<{ id: string; at: string }> = [];
  const fresh: ListedItem[] = [];
  const rereads: Array<{ id: string; readAt: string }> = [];
  for (const item of listed.values()) {
    const doc = docs.get(item.id);
    const due = dueOf(doc, now);
    if (!due) continue;
    if (due !== "reread" && doc?.requestedAt && days(now, doc.requestedAt) <= FB_PHOTOS_REQUEST_DAYS) {
      requested.push({ id: item.id, at: doc.requestedAt });
    } else if (due === "reread") {
      rereads.push({ id: item.id, readAt: doc!.readAt! });
    } else {
      fresh.push(item);
    }
  }
  requested.sort((a, b) => b.at.localeCompare(a.at));
  fresh.sort((a, b) => a.tier - b.tier || b.firstSeen.localeCompare(a.firstSeen) || a.id.localeCompare(b.id));
  rereads.sort((a, b) => a.readAt.localeCompare(b.readAt));
  return [...requested.map(entry => entry.id), ...fresh.map(item => item.id), ...rereads.map(entry => entry.id)].slice(0, Math.max(0, max));
}

/**
 * Documents to delete with their photos: no directory publishes the item, and nobody asked for it
 * or read it in the last {@link FB_PHOTOS_KEEP_UNLISTED_DAYS} days. A request for an id that was
 * never listed is cleaned up the same way.
 */
export function pruneTargets(
  docs: Iterable<QueueDoc>,
  listed: ReadonlyMap<string, ListedItem>,
  now: Date,
  max: number,
): string[] {
  const out: string[] = [];
  for (const doc of docs) {
    if (listed.has(doc.id)) continue;
    if (days(now, doc.requestedAt) < FB_PHOTOS_KEEP_UNLISTED_DAYS) continue;
    if (days(now, doc.readAt) < FB_PHOTOS_KEEP_UNLISTED_DAYS) continue;
    out.push(doc.id);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Whether this run's directory read is complete enough to delete by absence. A database hiccup
 * that returns an empty collection must not read as "nothing is listed any more".
 */
export function listedLooksWhole(listedNow: number, listedBefore: number | null): boolean {
  if (listedNow === 0) return false;
  return listedBefore === null || listedNow >= listedBefore * 0.6;
}

/** Reads in a row that found no item (and no sold mark) before the run stops: a block, not chance. */
export const FB_PHOTOS_TRIP_AFTER = 4;
/** Hours the job stays away from Facebook after the breaker trips, and after a lost session. */
export const FB_PHOTOS_PAUSE_HOURS = { tripped: 2, sessionLost: 6 } as const;

/**
 * Stops a run when Facebook stops answering with items. One page in twenty comes back without the
 * item node anyway (2 of 40 in the first run, 7/12/2026), so a single miss means nothing; four in a
 * row at that rate is one in 160.000, and keeping on reading through a soft block is what turns it
 * into a checkpoint on the owner's profile. A found or a sold item resets the count.
 */
export class ReadBreaker {
  private misses = 0;

  constructor(private readonly tripAfter = FB_PHOTOS_TRIP_AFTER) {}

  /** Records one read; true when the run must stop. */
  record(result: { found: boolean; gone: boolean }): boolean {
    this.misses = result.found || result.gone ? 0 : this.misses + 1;
    return this.tripped;
  }

  get tripped(): boolean {
    return this.misses >= this.tripAfter;
  }
}

/** Until when the job must not open a Facebook page, or null when it may read now. */
export function pausedUntil(state: { pausedUntil?: unknown } | null, now: Date): string | null {
  const until = typeof state?.pausedUntil === "string" ? Date.parse(state.pausedUntil) : NaN;
  return Number.isFinite(until) && until > now.getTime() ? new Date(until).toISOString() : null;
}
