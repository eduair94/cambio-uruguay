import { describe, expect, it } from "vitest";
import { ReadBreaker, newestPost, pagesLeft, pickGroups, postsPerDay, uruguayDay, type GroupState } from "../../classes/fbgroups/plan";

const now = new Date("2026-12-12T15:00:00Z");
const group = (id: string, hoursAgo: number | null, perDay: number | null): GroupState => ({
  id, name: id, kind: "alquiler", postsPerDay: perDay, newestPostId: null,
  lastReadAt: hoursAgo === null ? null : new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
});

describe("pickGroups", () => {
  it("reads a never-read group first", () => {
    expect(pickGroups([group("a", 100, 50), group("b", null, null)], now, 1).map(g => g.id)).toEqual(["b"]);
  });
  it("weighs time since the last read by how busy the group is", () => {
    expect(pickGroups([group("quiet", 10, 2), group("busy", 6, 90)], now, 2).map(g => g.id)).toEqual(["busy", "quiet"]);
  });
  it("takes at most n and breaks ties by id", () => {
    expect(pickGroups([group("b", 5, 10), group("a", 5, 10), group("c", 5, 10)], now, 2).map(g => g.id)).toEqual(["a", "b"]);
    expect(pickGroups([group("a", 5, 10)], now, 0)).toEqual([]);
  });
});

describe("the daily page budget", () => {
  it("counts days in Uruguay's time", () => {
    expect(uruguayDay(new Date("2026-12-12T02:00:00Z"))).toBe("2026-12-11");
    expect(uruguayDay(new Date("2026-12-12T03:00:00Z"))).toBe("2026-12-12");
  });
  it("starts fresh each day and never goes negative", () => {
    expect(pagesLeft({ day: "2026-12-11", pages: 99 }, now, 100)).toBe(100);
    expect(pagesLeft({ day: "2026-12-12", pages: 40 }, now, 100)).toBe(60);
    expect(pagesLeft({ day: "2026-12-12", pages: 140 }, now, 100)).toBe(0);
    expect(pagesLeft(null, now, 100)).toBe(100);
  });
});

describe("ReadBreaker", () => {
  it("trips at the fourth empty group in a row", () => {
    const breaker = new ReadBreaker();
    expect([0, 0, 0].map(n => breaker.record(n))).toEqual([false, false, false]);
    expect(breaker.record(0)).toBe(true);
  });
  it("starts over when a group brings posts", () => {
    const breaker = new ReadBreaker();
    expect([0, 0, 0, 5, 0, 0, 0].map(n => breaker.record(n))).toEqual([false, false, false, false, false, false, false]);
  });
});

describe("postsPerDay", () => {
  it("is the first measure when there is none", () => {
    expect(postsPerDay(null, 10, 12)).toBe(20);
  });
  it("moves 30 % toward a new measure", () => {
    expect(postsPerDay(20, 20, 12)).toBeCloseTo(26, 5);
  });
  it("never divides by less than an hour", () => {
    expect(postsPerDay(null, 2, 0)).toBe(48);
  });
});

describe("newestPost", () => {
  it("is the latest dated post; an undated one never wins", () => {
    const posts = [{ postId: "a", createdAt: "2026-12-10T10:00:00.000Z" }, { postId: "b", createdAt: null }, { postId: "c", createdAt: "2026-12-11T10:00:00.000Z" }];
    expect(newestPost(posts)?.postId).toBe("c");
    expect(newestPost([{ postId: "b", createdAt: null }])).toBeNull();
  });
});
