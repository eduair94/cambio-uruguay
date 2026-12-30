import { describe, expect, it } from "vitest";
import type { ClosedCheck } from "../../classes/closedlistings/confirm";
import { dayOf, downShares, portalVerdict, publishedDay, settled, withGaps, type PortalVerdict } from "../../classes/propertypanel/spells";

const answer = (what: ClosedCheck["answer"], at: string): ClosedCheck => ({ id: "infocasas:194570316", answer: what, at: `${at}T10:00:00.000Z` });
const LAST = "2026-12-10", row = { source: "infocasas", lastSeen: LAST };
const UP = portalVerdict(LAST, null, answer("up", "2026-12-21")), DOWN = portalVerdict(LAST, null, answer("down", "2026-12-21"));
const shares = new Map([["infocasas", 0.75]]);

describe("an advert we stopped seeing", () => {
  it("is gone when its portal says so, and still up when its portal says that", () => {
    expect(settled(row, DOWN, shares)).toEqual({ gone: 1, lastSeen: LAST });
    expect(settled(row, UP, shares)).toEqual({ gone: 0, lastSeen: "2026-12-21" });
  });

  it("lasted until the last day its portal said it was up, when it went down later", () => {
    const later = portalVerdict(LAST, UP, answer("down", "2026-12-28"));
    expect(later).toMatchObject({ answer: "down", upAt: UP!.at });
    expect(settled(row, later, shares)).toEqual({ gone: 1, lastSeen: "2026-12-21" });
  });

  it("keeps what its portal said once the answer is deleted", () => {
    expect(portalVerdict(LAST, DOWN, undefined)).toEqual(DOWN);
    expect(portalVerdict(LAST, DOWN, answer("unclear", "2027-01-05"))).toEqual(DOWN);
  });

  it("knows nothing from an answer of before we last saw it", () => {
    expect(portalVerdict(LAST, null, answer("down", "2026-12-05"))).toBeNull();
    expect(portalVerdict("2027-01-02", DOWN, undefined)).toBeNull();
  });

  it("counts for the share of its portal when nothing clear was said, and whole where nobody answers", () => {
    expect(settled(row, null, shares)).toEqual({ gone: 0.75, lastSeen: LAST });
    expect(settled(row, null, new Map())).toEqual({ gone: 0, lastSeen: LAST });
    expect(settled({ source: "mercadolibre", lastSeen: LAST }, null, shares)).toEqual({ gone: 1, lastSeen: LAST });
  });

  it("takes a portal's share from a hundred clear answers or more", () => {
    const said = (source: string, down: number, up: number) =>
      [...Array<PortalVerdict | null>(down).fill(DOWN), ...Array<PortalVerdict | null>(up).fill(UP), null].map(verdict => ({ source, verdict }));
    expect(downShares([...said("infocasas", 90, 30), ...said("casasweb", 60, 30)])).toEqual(new Map([["infocasas", 0.75]]));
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
    const home = { start: 1, end: 2, gone: 0, source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2 };
    const eight = [...Array.from({ length: 7 }, () => ({ ...home, priceUyu: 30_000 })), { ...home, priceUyu: 36_000 }];
    expect(withGaps(eight).map(item => item.gapPct)).toEqual([0, 0, 0, 0, 0, 0, 0, expect.closeTo(20, 5)]);
    expect(withGaps(eight.slice(1)).every(item => item.gapPct === null)).toBe(true);
    expect(withGaps(eight.map(item => ({ ...item, neighborhood: "" }))).every(item => item.gapPct === null)).toBe(true);
    expect(withGaps(eight)[0]).not.toHaveProperty("priceUyu");
  });
});
