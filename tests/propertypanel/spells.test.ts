import { describe, expect, it } from "vitest";
import type { ClosedCheck } from "../../classes/closedlistings/confirm";
import { dayOf, publishedDay, settled, withGaps } from "../../classes/propertypanel/spells";

const checks = (answer: ClosedCheck["answer"], at: string) => new Map([["infocasas:194570316", { id: "infocasas:194570316", answer, at }]]);
const row = { advertId: "infocasas:194570316", source: "infocasas", lastSeen: "2026-12-10" };

describe("an advert we stopped seeing", () => {
  it("is gone when its portal says so, and still up when its portal says that", () => {
    expect(settled(row, checks("down", "2026-12-21T10:00:00.000Z"))).toEqual({ gone: true, lastSeen: "2026-12-10" });
    expect(settled(row, checks("up", "2026-12-21T10:00:00.000Z"))).toEqual({ gone: false, lastSeen: "2026-12-21" });
  });

  it("is neither without a clear answer, or with one from before we last saw it", () => {
    for (const known of [new Map(), checks("unclear", "2026-12-21T10:00:00.000Z"), checks("down", "2026-12-05T10:00:00.000Z")]) {
      expect(settled(row, known)).toEqual({ gone: false, lastSeen: "2026-12-10" });
    }
  });

  it("counts as gone on a portal that answers about no single advert", () => {
    expect(settled({ advertId: "mercadolibre:MLU1", source: "mercadolibre", lastSeen: "2026-12-10" }, new Map())).toEqual({ gone: true, lastSeen: "2026-12-10" });
  });
});

describe("what the time model needs of each advert", () => {
  it("starts the day it was published, or the day we saw it if that was before", () => {
    expect(publishedDay("2026-12-05", "2026-11-20")).toBe(dayOf("2026-11-20"));
    expect(publishedDay("2026-12-05", "2026-12-09")).toBe(dayOf("2026-12-05"));
    expect(publishedDay("2026-12-05", null)).toBe(dayOf("2026-12-05"));
    expect(publishedDay(undefined, "")).toBeNaN();
  });

  it("compares a rent with eight alike, and says nothing with fewer or without a zone", () => {
    const home = { start: 1, end: 2, gone: false, source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2 };
    const eight = [...Array.from({ length: 7 }, () => ({ ...home, priceUyu: 30_000 })), { ...home, priceUyu: 36_000 }];
    expect(withGaps(eight).map(item => item.gapPct)).toEqual([0, 0, 0, 0, 0, 0, 0, expect.closeTo(20, 5)]);
    expect(withGaps(eight.slice(1)).every(item => item.gapPct === null)).toBe(true);
    expect(withGaps(eight.map(item => ({ ...item, neighborhood: "" }))).every(item => item.gapPct === null)).toBe(true);
    expect(withGaps(eight)[0]).not.toHaveProperty("priceUyu");
  });
});
