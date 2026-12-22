// Which item pages the photo job reads this run, and which stored photos it may delete. Pure.
//
// Every page read is spent on a logged-in Facebook session that four other jobs also use, so the
// order is by usefulness:
//   1. an item someone watches ("avisarme si se vende"), once a day: the notice is only as quick as
//      this re-read;
//   2. an item a visitor opened in the quick view in the last week (the app writes `requestedAt`),
//      as long as a directory still publishes it: a request alone is not a reason (anyone can ask
//      for any id);
//   3. a reserved or paused item, every 3 days for 30 days after it changed: it may come back, and
//      hiding it takes it out of every directory list, so it is a candidate on its own;
//   4. an item the harvest stopped seeing two days ago: most of them were sold, and only the read
//      proves it. Capped, so it never stalls the photo coverage;
//   5. never-read items, the small directories first (tier), newest first;
//   6. a re-read, oldest first, once a month: the seller may have changed the photos.
// A failed read waits 1, 3 and 7 days, then a month; a sold item is never read again.
import { effectiveState } from "./state";
import type { FbItemPhotoDocument, ListedItem } from "./types";

export const FB_PHOTOS_REREAD_DAYS = 30;
/** How long a visitor's request moves an item to the front of the queue. */
export const FB_PHOTOS_REQUEST_DAYS = 7;
/** Photos of an item no directory publishes any more are kept this long, then deleted. */
export const FB_PHOTOS_KEEP_UNLISTED_DAYS = 14;
/** A watched item is read again after this many hours. */
export const FB_PHOTOS_WATCH_HOURS = 24;
/** A reserved or paused item is read again after this many days… */
export const FB_PHOTOS_UNAVAILABLE_RECHECK_DAYS = 3;
/** …for this many days after it changed: a listing the seller deleted also reads as paused, for good. */
export const FB_PHOTOS_UNAVAILABLE_WINDOW_DAYS = 30;
/** Reads per run for items the harvest stopped seeing (lane 4), out of the run's 40. */
export const FB_PHOTOS_RECHECK_MAX = 12;
/** A listed item whose `lastSeen` is this many days old goes to lane 4. */
export const FB_PHOTOS_STALE_SEEN_DAYS = 2;

/** Days to wait after the n-th failed read in a row (n ≥ 1). */
export function retryDelayDays(failures: number): number {
  return [1, 3, 7][failures - 1] ?? 30;
}

// `state`/`stateSince`/`photos` are optional: documents read before the state was recorded lack the
// first two, and only the prune looks at the photos.
export type QueueDoc = Pick<FbItemPhotoDocument, "id" | "readAt" | "found" | "gone" | "nextTryAt" | "requestedAt"> &
  Partial<Pick<FbItemPhotoDocument, "state" | "stateSince" | "photos">>;

const days = (now: Date, iso: string | null | undefined): number => (iso ? (now.getTime() - Date.parse(iso)) / 86_400_000 : Infinity);

type Due = "new" | "retry" | "unavailable" | "reread" | null;

/** Reserved or paused, and still inside the window in which it is re-read. */
function unavailableInWindow(doc: QueueDoc, now: Date): boolean {
  const state = effectiveState(doc);
  if (state === "live" || state === "sold") return false;
  // A legacy `gone` document has no date to measure from: it is read once, and that read dates it.
  return !doc.stateSince || days(now, doc.stateSince) <= FB_PHOTOS_UNAVAILABLE_WINDOW_DAYS;
}

/** A sold item, or one waiting out a failed read, is not read by any lane. */
function blocked(doc: QueueDoc | undefined, now: Date): boolean {
  if (!doc) return false;
  if (effectiveState(doc) === "sold") return true;
  return Boolean(doc.nextTryAt && Date.parse(doc.nextTryAt) > now.getTime());
}

function dueOf(doc: QueueDoc | undefined, now: Date): Due {
  if (!doc) return "new";
  if (blocked(doc, now)) return null;
  if (effectiveState(doc) !== "live") {
    return unavailableInWindow(doc, now) && days(now, doc.readAt) >= FB_PHOTOS_UNAVAILABLE_RECHECK_DAYS ? "unavailable" : null;
  }
  if (!doc.readAt) return "new";
  if (!doc.found) return "retry";
  return days(now, doc.readAt) >= FB_PHOTOS_REREAD_DAYS ? "reread" : null;
}

/** Never read first, then the oldest read. */
const byReadAt = (a: { readAt: string | null }, b: { readAt: string | null }): number => (a.readAt ?? "").localeCompare(b.readAt ?? "");

export function selectTargets(
  listed: ReadonlyMap<string, ListedItem>,
  docs: ReadonlyMap<string, QueueDoc>,
  now: Date,
  max: number,
  watched: ReadonlySet<string> = new Set(),
): string[] {
  const ids = new Set(listed.keys());
  for (const doc of docs.values()) if (unavailableInWindow(doc, now)) ids.add(doc.id);
  for (const id of watched) ids.add(id);

  const staleDay = new Date(now.getTime() - FB_PHOTOS_STALE_SEEN_DAYS * 86_400_000).toISOString().slice(0, 10);
  const watchedDue: Array<{ id: string; readAt: string | null }> = [];
  const requested: Array<{ id: string; at: string }> = [];
  const unavailable: Array<{ id: string; readAt: string | null }> = [];
  const unseen: Array<{ item: ListedItem; due: Due; readAt: string | null }> = [];
  const fresh: ListedItem[] = [];
  const rereads: Array<{ id: string; readAt: string | null }> = [];
  for (const id of ids) {
    const doc = docs.get(id);
    const item = listed.get(id);
    if (blocked(doc, now)) continue;
    if (watched.has(id) && days(now, doc?.readAt) * 24 >= FB_PHOTOS_WATCH_HOURS) {
      watchedDue.push({ id, readAt: doc?.readAt ?? null });
      continue;
    }
    const due = dueOf(doc, now);
    if (due === "unavailable") {
      unavailable.push({ id, readAt: doc!.readAt });
      continue;
    }
    // The lanes below are for listed items only: an unlisted live id is nobody's to read.
    if (!item) continue;
    if ((due === "new" || due === "retry") && doc?.requestedAt && days(now, doc.requestedAt) <= FB_PHOTOS_REQUEST_DAYS) {
      requested.push({ id, at: doc.requestedAt });
      continue;
    }
    // An unavailable item that is not due yet stays out of lane 4: its own lane re-reads it.
    const live = !doc || effectiveState(doc) === "live";
    if (live && item.lastSeen && item.lastSeen.slice(0, 10) <= staleDay && days(now, doc?.readAt) >= FB_PHOTOS_UNAVAILABLE_RECHECK_DAYS) {
      unseen.push({ item, due, readAt: doc?.readAt ?? null });
      continue;
    }
    if (due === "reread") rereads.push({ id, readAt: doc!.readAt });
    else if (due) fresh.push(item);
  }

  unseen.sort((a, b) => a.item.tier - b.item.tier || a.item.lastSeen.localeCompare(b.item.lastSeen) || a.item.id.localeCompare(b.item.id));
  // What lane 4 has no room for this run still goes where it would have gone without that lane.
  for (const entry of unseen.slice(FB_PHOTOS_RECHECK_MAX)) {
    if (entry.due === "reread") rereads.push({ id: entry.item.id, readAt: entry.readAt });
    else if (entry.due) fresh.push(entry.item);
  }
  watchedDue.sort(byReadAt);
  requested.sort((a, b) => b.at.localeCompare(a.at));
  unavailable.sort(byReadAt);
  fresh.sort((a, b) => a.tier - b.tier || b.firstSeen.localeCompare(a.firstSeen) || a.id.localeCompare(b.id));
  rereads.sort(byReadAt);
  return [
    ...watchedDue.map(entry => entry.id),
    ...requested.map(entry => entry.id),
    ...unavailable.map(entry => entry.id),
    ...unseen.slice(0, FB_PHOTOS_RECHECK_MAX).map(entry => entry.item.id),
    ...fresh.map(item => item.id),
    ...rereads.map(entry => entry.id),
  ].slice(0, Math.max(0, max));
}

/** One pending contact every this many reads. */
export const FB_PHOTOS_PENDING_EVERY = 10;

/**
 * Adds to a run the items whose phone is still to be read (`advertcontacts` with `pending`), one in
 * every {@link FB_PHOTOS_PENDING_EVERY} and in place of the least useful reads. Most are old adverts
 * no directory lists any more, so many of their pages are gone: together at the front they would look
 * like a block and trip the {@link ReadBreaker}.
 */
export function spreadPending(
  targets: readonly string[],
  pending: readonly string[],
  docs: ReadonlyMap<string, QueueDoc>,
  now: Date,
  max: number,
): string[] {
  const planned = new Set(targets);
  const extra = pending
    .filter(id => !planned.has(id) && !blocked(docs.get(id), now))
    .slice(0, Math.floor(max / FB_PHOTOS_PENDING_EVERY));
  const kept = targets.slice(0, Math.max(0, max - extra.length));
  const out: string[] = [];
  kept.forEach((id, index) => {
    if (index % (FB_PHOTOS_PENDING_EVERY - 1) === 0 && extra.length) out.push(extra.shift()!);
    out.push(id);
  });
  return out;
}

/**
 * What to clean up among the items no directory publishes, once nobody asked for them or read them
 * in the last {@link FB_PHOTOS_KEEP_UNLISTED_DAYS} days (a request for an id that was never listed
 * is cleaned up the same way):
 * - `deleteDoc`: a live item nobody watches, deleted whole with its photos;
 * - `dropPhotos`: a sold, reserved or paused item, or a watched one. Its record stays for good (it
 *   is what keeps a directory from publishing it again, and what a watcher's notice is built on);
 *   only its photos go, and only while it still has some.
 * For an unavailable item the 14 days count from the day it changed, which is when it left the
 * lists: counting from the last read, its 3-day re-reads would keep the photos the whole window.
 */
export function pruneTargets(
  docs: Iterable<QueueDoc>,
  listed: ReadonlyMap<string, ListedItem>,
  now: Date,
  max: number,
  watched: ReadonlySet<string> = new Set(),
): { deleteDoc: string[]; dropPhotos: string[] } {
  const deleteDoc: string[] = [];
  const dropPhotos: string[] = [];
  for (const doc of docs) {
    if (deleteDoc.length + dropPhotos.length >= max) break;
    if (listed.has(doc.id)) continue;
    if (days(now, doc.requestedAt) < FB_PHOTOS_KEEP_UNLISTED_DAYS) continue;
    const live = effectiveState(doc) === "live";
    if (days(now, live ? doc.readAt : (doc.stateSince ?? doc.readAt)) < FB_PHOTOS_KEEP_UNLISTED_DAYS) continue;
    if (live && !watched.has(doc.id)) deleteDoc.push(doc.id);
    else if (doc.photos?.length) dropPhotos.push(doc.id);
  }
  return { deleteDoc, dropPhotos };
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
