import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WATCHED } from "../../classes/freshness/registry";
import { dayOf } from "../../classes/propertypanel/spells";
import { PANEL_METAS, panelRefusal, priceChanges, rentAdverts } from "../../classes/propertypanel/store";
import type { PanelMeta } from "../../classes/propertypanel/types";

const meta = (rent: number, sale: number, estimated = 0.7): PanelMeta => ({
  rows: { rent: { total: rent, estimated: rent * estimated, timed: 0, withAgency: 0 }, sale: { total: sale, estimated: sale * estimated, timed: 0, withAgency: 0 } },
  departures: 0,
}) as PanelMeta;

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
  const read = (...offers: object[]) => rentAdverts({ ...home, offers }, new Map([["alquiler:infocasas:123", 2]]), dayOf("2026-12-30"));

  it("reads each from its own facts, and the home's only when it has none", () => {
    expect(read(offer)).toEqual([expect.objectContaining({
      id: "rent:infocasas:123", page: "home", neighborhood: "Pocitos", bedrooms: 1, areaM2: 45, agencyKey: "infocasas:9", owner: false, since: "2026-11-20", changes: 2,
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
  expect(priceChanges([{ p: 100, c: "USD" }, { p: 90, c: "USD" }, { p: 90, c: "USD" }, { p: 3_600, c: "UYU" }, { p: 3_500, c: "UYU" }])).toBe(2);
  expect(priceChanges(undefined)).toBe(0);
});

it("the job is registered, deployed and watched", () => {
  expect(readFileSync("ecosystem.config.js", "utf8")).toContain("dist/sync_property_panel.js");
  expect(readFileSync("scripts/deploy-backend.sh", "utf8")).toContain("currency-property-panel");
  expect(WATCHED.some(row => row.collection === PANEL_METAS)).toBe(true);
});
