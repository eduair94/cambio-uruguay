import { describe, expect, it } from "vitest";
import { ReadBreaker, newestPost, pagesLeft, pickGroups, postsPerDay, scrollsFor, uruguayDay, yieldWeight, type GroupState } from "../../classes/fbgroups/plan";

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

describe("reading where the adverts are", () => {
  const mixed = (id: string, reads: number, stored: number, useful: number, hoursAgo = 10): GroupState => ({ ...group(id, hoursAgo, 10), kind: "mixto", reads, stored, useful });

  it("weighs a buy-and-sell group fully, whatever it yielded", () => {
    expect(yieldWeight({ ...group("a", 1, 10), kind: "compraventa", reads: 9, stored: 30, useful: 0 })).toBe(1);
  });
  it("gives an unmeasured group the benefit of the doubt", () => {
    expect(yieldWeight(mixed("a", 1, 13, 0))).toBe(1);
    expect(yieldWeight(mixed("a", 5, 0, 0))).toBe(1);
  });
  it("reads a measured group with no advert about one turn in ten, never zero", () => {
    expect(yieldWeight(mixed("a", 2, 13, 0))).toBe(0.1);
  });
  it("weighs a mixed group that sells by its share of adverts", () => {
    expect(yieldWeight(mixed("a", 3, 10, 2))).toBeCloseTo(0.5, 5);
    expect(yieldWeight(mixed("a", 3, 10, 9))).toBe(1);
  });
  it("puts a buy-and-sell group before a barren one read long before", () => {
    const sells = { ...group("sells", 4, 10), kind: "compraventa" as const, reads: 4, stored: 20, useful: 6 };
    expect(pickGroups([mixed("cats", 3, 16, 0, 30), sells], now, 1).map(g => g.id)).toEqual(["sells"]);
  });
  it("reads never-read buy-and-sell groups before never-read mixed ones", () => {
    const fresh = (id: string, kind: GroupState["kind"]): GroupState => ({ ...group(id, null, null), kind });
    expect(pickGroups([fresh("a", "mixto"), fresh("b", "compraventa")], now, 2).map(g => g.id)).toEqual(["b", "a"]);
  });
  it("scrolls deeper only where the posts are adverts", () => {
    expect(scrollsFor({ ...group("a", 1, 10), kind: "compraventa" }, 3, 6)).toBe(6);
    expect(scrollsFor(mixed("b", 0, 0, 0), 3, 6)).toBe(3);
    expect(scrollsFor(mixed("c", 3, 10, 9), 3, 6)).toBe(6);
    expect(scrollsFor(mixed("d", 3, 10, 0), 3, 6)).toBe(3);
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
