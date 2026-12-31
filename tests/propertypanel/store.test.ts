import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WATCHED } from "../../classes/freshness/registry";
import { dayOf } from "../../classes/propertypanel/spells";
import { PANEL_METAS, panelRefusal, priceMove, rentAdverts } from "../../classes/propertypanel/store";
import type { PanelMeta } from "../../classes/propertypanel/types";

const meta = (rent: number, sale: number, estimated = 0.7): PanelMeta => ({
  rows: { rent: { total: rent, estimated: rent * estimated, timed: 0, withAgency: 0 }, sale: { total: sale, estimated: sale * estimated, timed: 0, withAgency: 0 } },
  departures: 0,
}) as PanelMeta;

const LOG = [{ d: "2026-11-20", p: 28_000, c: "UYU" }, { d: "2026-12-01", p: 32_000, c: "UYU" }, { d: "2026-12-10", p: 30_000, c: "UYU" }];
describe("a thin run does not replace a good one", () => {
  it("refuses an empty operation, 40 % fewer adverts or 40 % fewer estimates", () => {
    expect(panelRefusal(meta(1_000, 500), null)).toBeNull();
    expect(panelRefusal(meta(700, 400), meta(1_000, 500))).toBeNull();
    expect(panelRefusal(meta(1_000, 0), null)).toMatch(/^sale/);
    expect(panelRefusal(meta(590, 500), meta(1_000, 500))).toMatch(/^rent: 590 adverts/);
    expect(panelRefusal(meta(1_000, 500, 0.3), meta(1_000, 500))).toMatch(/estimates/);
    expect(panelRefusal({ ...meta(1_000, 500), departures: 100 }, { ...meta(1_000, 500), departures: 900 })).toMatch(/departures/);
  });
});

describe("the adverts of a rental home", () => {
  const offer = {
    source: "infocasas", listingId: "infocasas:123", url: "https://portal/123", title: "Apartamento", price: 30_000, currency: "UYU", sellerName: "Acsa", sellerType: "inmobiliaria",
    agency: { key: "infocasas:9" }, firstSeen: "2026-12-05T10:00:00.000Z", publishedAt: "2026-11-20", lastSeen: "2026-12-29T10:00:00.000Z",
    identity: { version: 1, propertyType: "apartamento", department: "Montevideo", neighborhood: "Pocitos", bedrooms: 1, area: 45 },
  };
  const home = { key: "home", propertyType: "apartamento", department: "Montevideo", neighborhood: "Cordón", bedrooms: 2, offers: [offer] };
  const read = (...offers: object[]) => rentAdverts({ ...home, offers }, new Map([["alquiler:infocasas:123", LOG]]), dayOf("2026-12-30"));

  it("reads each from its own facts, and the home's only when it has none", () => {
    expect(read(offer)).toEqual([expect.objectContaining({
      id: "rent:infocasas:123", page: "home", neighborhood: "Pocitos", bedrooms: 1, areaM2: 45, agencyKey: "infocasas:9", owner: false, since: "2026-11-20", changes: 2, changedPct: 7.1, lastPct: -6.3, changedOn: "2026-12-10",
    })]);
    expect(read({ ...offer, identity: undefined })[0]).toMatchObject({ neighborhood: "Cordón", bedrooms: 2 });
  });

  it("marks one no longer seen, and leaves out one without a price or that is not a home", () => {
    expect(read(offer, { ...offer, lastSeen: "2026-12-15T10:00:00.000Z" }).map(row => row.live)).toEqual([true, false]);
    expect(read({ ...offer, price: 0 }, { ...offer, identity: { ...offer.identity, propertyType: "local" } })).toEqual([]);
  });

  it("knows an owner", () => {
    expect(read({ ...offer, sellerType: "particular" })[0]!.owner).toBe(true);
    expect(read({ ...offer, ownerDirect: { declared: true } })[0]!.owner).toBe(true);
  });
});

it("counts the times a price moved, never a change of currency", () => {
  const points = [{ d: "2026-10-01", p: 100, c: "USD" }, { d: "2026-11-01", p: 90, c: "USD" }, { d: "2026-11-09", p: 90, c: "USD" }], none = { changes: 0, changedPct: null, lastPct: null, changedOn: null };
  expect(priceMove(points)).toEqual({ changes: 1, changedPct: -10, lastPct: -10, changedOn: "2026-11-01" });
  // Another currency is another price list: it counts from there.
  expect(priceMove([...points, { d: "2026-12-01", p: 3_600, c: "UYU" }])).toEqual(none);
  expect(priceMove([...points, { d: "2026-12-01", p: 3_600, c: "UYU" }, { d: "2026-12-05", p: 3_500, c: "UYU" }, { d: "2026-12-20", p: 3_780, c: "UYU" }])).toEqual({ changes: 2, changedPct: 5, lastPct: 8, changedOn: "2026-12-20" });
  expect(priceMove([{ d: "2026-10-01", p: 2_990, c: "USD" }, { d: "2026-10-04", p: 299, c: "USD" }])).toEqual({ changes: 1, changedPct: null, lastPct: null, changedOn: "2026-10-04" });
  expect(priceMove(undefined)).toEqual(none);
});

it("tells the last change from the whole way, and closes the log with the price of today", () => {
  const down = [{ d: "2026-10-01", p: 1_000, c: "USD" }, { d: "2026-11-01", p: 800, c: "USD" }, { d: "2026-12-20", p: 900, c: "USD" }];
  expect(priceMove(down)).toMatchObject({ changedPct: -10, lastPct: 12.5 });
  expect(priceMove(down, { d: "2026-12-30", p: 900, c: "USD" })).toMatchObject({ changes: 2, changedOn: "2026-12-20" });
  expect(priceMove(down, { d: "2026-12-30", p: 1_000, c: "USD" })).toEqual({ changes: 3, changedPct: 0, lastPct: 11.1, changedOn: "2026-12-30" });
});

it("a price that means «ask» is not a change, today nor any other day", () => {
  const log = [{ d: "2026-12-01", p: 25_000, c: "UYU" }, { d: "2026-12-10", p: 24_000, c: "UYU" }];
  expect(priceMove(log, { d: "2026-12-30", p: 11_111, c: "UYU" })).toEqual(priceMove(log));
});

it("the job is registered, deployed and watched", () => {
  expect(readFileSync("ecosystem.config.js", "utf8")).toContain("dist/sync_property_panel.js");
  expect(readFileSync("scripts/deploy-backend.sh", "utf8")).toContain("currency-property-panel");
  expect(WATCHED.some(row => row.collection === PANEL_METAS)).toBe(true);
});
