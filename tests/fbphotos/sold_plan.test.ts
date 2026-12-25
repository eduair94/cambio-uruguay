import { describe, expect, it, vi } from "vitest";
import { marketplaceListUrl } from "../../classes/facebook/search";
import { nextSoldStates, pickSoldLists, soldListId, soldSearches } from "../../classes/fbphotos/soldPlan";

vi.mock("../../classes/appdb", () => ({ appConnection: () => ({}), appModel: () => ({}) }));

const now = new Date("2026-12-25T12:00:00.000Z");
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();

describe("soldSearches", () => {
  const plan = soldSearches();
  it("asks Facebook for sold items in every list, each list once", () => {
    expect(plan.length).toBeGreaterThan(60);
    expect(new Set(plan.map(soldListId)).size).toBe(plan.length);
    for (const search of plan) {
      expect(new URL(marketplaceListUrl(search)).searchParams.get("availability")).toBe("out of stock");
      expect(new URL(marketplaceListUrl(search)).searchParams.get("sortBy")).toBe("creation_time_descend");
    }
  });
  it("covers every directory with Facebook adverts", () => {
    const words = plan.map(search => search.query);
    for (const word of ["pc gamer", "moto", "alquiler", "kwid"]) expect(words).toContain(word);
    expect(words.some(word => /monopat/i.test(word))).toBe(true);
    expect(words.some(word => /c[ée]sped/i.test(word))).toBe(true);
    expect(words.some(word => /heladera/i.test(word))).toBe(true);
  });
  it("only reads the category that honours the filter, and keeps price bands only there", () => {
    expect(new Set(plan.flatMap(search => search.category ?? []))).toEqual(new Set(["vehicles"]));
    expect(plan.some(search => !search.category && search.params?.minPrice !== undefined)).toBe(false);
    expect(plan.some(search => search.category && search.params?.minPrice !== undefined)).toBe(true);
    expect(plan.some(search => search.params?.radius !== undefined && search.location !== "montevideo")).toBe(true);
  });
});

describe("pickSoldLists", () => {
  const plan = ["a", "b", "c", "d"].map(query => ({ location: "montevideo", query }));
  const id = (query: string) => soldListId({ location: "montevideo", query });
  it("starts with the lists never read, then the oldest, sooner if they found something", () => {
    const known = [
      { id: id("a"), readAt: ago(10), hits: 0 },
      { id: id("b"), readAt: ago(4), hits: 20 },
      { id: id("c"), readAt: ago(12), hits: 0 },
    ];
    expect(pickSoldLists(plan, known, now, 4).map(search => search.query)).toEqual(["d", "b", "c", "a"]);
    expect(pickSoldLists(plan, known, now, 1).map(search => search.query)).toEqual(["d"]);
  });
  it("remembers what loaded, keeps the turn of what did not, and forgets a list out of the plan", () => {
    const known = [{ id: id("a"), readAt: ago(10), hits: 3 }, { id: "montevideo|vieja", readAt: ago(1), hits: 9 }];
    expect(nextSoldStates(plan, known, [{ id: id("b"), hits: 0 }], now.toISOString())).toEqual([
      { id: id("a"), readAt: ago(10), hits: 3 },
      { id: id("b"), readAt: now.toISOString(), hits: 0 },
    ]);
  });
});
