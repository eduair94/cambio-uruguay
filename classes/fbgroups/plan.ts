// Which groups a run reads, and when it stops. The account is the owner's real profile, so the
// budget is small and even: a few groups per run, a daily cap on page loads, and a stop when
// Facebook starts serving empty feeds (reading through a soft block is what turns it into a
// checkpoint).
import type { FbGroupKind } from "./types";

export interface GroupState {
  id: string;
  name: string;
  kind: FbGroupKind;
  lastReadAt: string | null;
  postsPerDay: number | null;
  newestPostId: string | null;
  /** Times the group was read. Absent = unknown (counted as never measured). */
  reads?: number;
  /** Stored posts of the group, and how many of them are adverts or requests (not `otro`). */
  stored?: number;
  useful?: number;
}

/** A group nobody has measured yet is assumed this busy. */
const DEFAULT_POSTS_PER_DAY = 10;
/** Reads after which a group's yield is believed: before that, every group gets the benefit of the doubt. */
const MEASURED_AFTER_READS = 2;
/** A measured group that never brought an advert: read about once every ten turns of a buy-and-sell one. */
const BARREN_WEIGHT = 0.1;

/** The groups whose posts are adverts by design: read at full weight whatever their measured yield. */
const SELLING_KINDS = new Set<FbGroupKind>(["alquiler", "autos", "compraventa"]);

/**
 * How much of a group's feed is worth reading. The session also belongs to groups that have nothing
 * to do with buying and selling (measured 2026-12-12: 80 of its 100 groups, and 354 of 373 stored
 * posts were `otro`); reading them at the same rate spent most of every run on pet photos and TV
 * series. A buy-and-sell group weighs 1; any other weighs what its stored posts say once it was read
 * twice: never zero, so a neighbourhood group that starts selling comes back.
 */
export function yieldWeight(group: GroupState): number {
  if (SELLING_KINDS.has(group.kind)) return 1;
  if ((group.reads ?? 0) < MEASURED_AFTER_READS || !group.stored) return 1;
  const share = (group.useful ?? 0) / group.stored;
  return share > 0 ? Math.min(1, 0.3 + share) : BARREN_WEIGHT;
}

function score(group: GroupState, now: Date): number {
  // Never read: first, buy-and-sell groups before the rest.
  if (!group.lastReadAt) return Number.MAX_SAFE_INTEGER - (SELLING_KINDS.has(group.kind) ? 0 : 1);
  const hours = Math.max(0, (now.getTime() - Date.parse(group.lastReadAt)) / 3_600_000);
  return hours * (1 + Math.min(group.postsPerDay ?? DEFAULT_POSTS_PER_DAY, 100) / 10) * yieldWeight(group);
}

/** How deep to scroll a group: further where its posts are adverts (a newest-first read stops at the first known post anyway). */
export function scrollsFor(group: GroupState, base: number, productive: number): number {
  return yieldWeight(group) >= 1 && (SELLING_KINDS.has(group.kind) || (group.useful ?? 0) > 0) ? Math.max(base, productive) : base;
}

/** The `n` groups that most need a read: time since the last one, weighted by how busy each is and by what it yields. */
export function pickGroups(groups: readonly GroupState[], now: Date, n: number): GroupState[] {
  if (n <= 0) return [];
  return [...groups]
    .map(group => ({ group, score: score(group, now) }))
    .sort((a, b) => (b.score === a.score ? a.group.id.localeCompare(b.group.id) : b.score > a.score ? 1 : -1))
    .slice(0, n)
    .map(entry => entry.group);
}

/** The calendar day in Uruguay (UTC−3, no daylight saving since 2015). */
export function uruguayDay(now: Date): string {
  return new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

export function pagesLeft(meta: { day?: string; pages?: number } | null, now: Date, maxDay: number): number {
  if (!meta || meta.day !== uruguayDay(now)) return maxDay;
  return Math.max(0, maxDay - (meta.pages ?? 0));
}

/** Trips at the `limit`-th group in a row that brought no post at all. */
export class ReadBreaker {
  private empty = 0;
  constructor(private readonly limit = 4) {}
  record(posts: number): boolean {
    this.empty = posts > 0 ? 0 : this.empty + 1;
    return this.empty >= this.limit;
  }
}

/** Exponential moving average (α 0.3) of new posts per day, measured over at least an hour. */
export function postsPerDay(previous: number | null, newPosts: number, hoursSinceLastRead: number): number {
  const measured = (newPosts * 24) / Math.max(1, hoursSinceLastRead);
  return previous === null ? measured : previous + 0.3 * (measured - previous);
}

/** The latest dated post of a read: an undated one never wins (it would sort first as "null"). */
export function newestPost<T extends { postId: string; createdAt: string | null }>(posts: readonly T[]): T | null {
  let newest: T | null = null;
  for (const post of posts) if (post.createdAt && (!newest || post.createdAt > newest.createdAt!)) newest = post;
  return newest;
}
