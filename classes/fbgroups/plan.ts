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
}

/** A group nobody has measured yet is assumed this busy. */
const DEFAULT_POSTS_PER_DAY = 10;

function score(group: GroupState, now: Date): number {
  if (!group.lastReadAt) return Number.POSITIVE_INFINITY;
  const hours = Math.max(0, (now.getTime() - Date.parse(group.lastReadAt)) / 3_600_000);
  return hours * (1 + Math.min(group.postsPerDay ?? DEFAULT_POSTS_PER_DAY, 100) / 10);
}

/** The `n` groups that most need a read: time since the last one, weighted by how busy each is. */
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
