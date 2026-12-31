import { describe, expect, it } from "vitest";
import { dayOf } from "../../classes/propertypanel/spells";
import type { Spell } from "../../classes/propertypanel/time";
import type { PanelRow } from "../../classes/propertypanel/types";
import { buildZones } from "../../classes/propertypanel/zones";

const TODAY = dayOf("2026-12-30"), range = { today: TODAY, from: TODAY - 90, to: TODAY - 11 };
const row = (i: number, over: Partial<PanelRow> = {}): PanelRow => ({
  homeSince: over.since ?? "2026-10-01", homeLastPct: over.lastPct ?? null, homeChangedOn: over.changedOn ?? null,
  id: `rent:infocasas:${i}`, operation: "rent", source: "infocasas", listingId: `infocasas:${i}`, page: `h-${i}`, url: "", title: "", department: "Montevideo", neighborhood: "Pocitos", zone: "rent|montevideo|pocitos",
  propertyType: "apartamento", bedrooms: 2, areaM2: 60, price: { amount: 1_000, currency: "USD" }, priceUsd: 1_000 + 10 * i, estimate: { usd: 1_000, lowUsd: 800, highUsd: 1_200, n: 20, gapPct: i }, time: null,
  since: "2026-10-01", changes: 0, changedPct: null, lastPct: null, changedOn: null, zoneAgeDays: null, late: false, agencyId: null, agencyBasis: null, copies: [], home: `rent:infocasas:${i}`, portals: ["infocasas"], lead: true, ...over,
});
const spell = (over: Partial<Spell> = {}): Spell => ({ start: TODAY - 90, end: TODAY - 20, gone: 1, source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, gapPct: 0, ...over });
const agencies = [{ id: "a", name: "Agencia A", names: [], adverts: 5, matched: 0, place: null }];

describe("the summary of a zone", () => {
  it("counts a home on two portals once, from the day it came out", () => {
    const same = { homeLastPct: -10, homeChangedOn: "2026-12-22", homeSince: "2026-10-01" };
    const copy = row(1, { id: "rent:elpais:1", since: "2026-12-20", agencyId: "a", ...same });
    const [zone] = buildZones([...Array.from({ length: 9 }, (_, i) => row(i, i === 1 ? same : {})), copy], agencies, [], range);
    expect(zone).toMatchObject({ id: "rent|montevideo|pocitos|apartamento", homes: 9, entered: 0, lowered: 1, ageDays: 90, agencies: [{ id: "a", homes: 1 }], byBedrooms: [{ bedrooms: 2, n: 9, lowUsd: 1_020, usd: 1_040, highUsd: 1_060 }] });
  });

  it("tells what came out, changed its price and left in the last thirty days", () => {
    const rows = [row(1, { since: "2026-12-10" }), row(2, { changes: 1, changedPct: 5, lastPct: -5, changedOn: "2026-12-15" }), row(3, { changes: 2, changedPct: -4, lastPct: 4, changedOn: "2026-12-29" }), row(4, { changes: 1, changedPct: -9, lastPct: -9, changedOn: "2026-10-15" })];
    const spells = [spell(), spell({ gone: 0.4 }), spell({ gone: 0.4 }), spell({ gone: 0 }), spell({ end: TODAY - 60 }), spell({ end: TODAY - 3 }), spell({ propertyType: "casa" })];
    expect(buildZones(rows, [], spells, range)[0]).toMatchObject({ entered: 1, lowered: 1, raised: 1, left: 2, leftDays: 30, ageDays: null, byBedrooms: [] });
    // The register of departures started nineteen days before the last one we can tell.
    expect(buildZones(rows, [], spells, { ...range, from: TODAY - 29 })[0]!.leftDays).toBe(19);
    expect(buildZones(rows.map(item => ({ ...item, operation: "sale", zone: "sale|montevideo|pocitos" })), [], spells, range)[0]!.left).toBeNull();
  });

  it("orders the agencies by homes, with the middle of what they ask over the estimate", () => {
    const rows = [...[5, 10, 30].map(i => row(i, { agencyId: "a" })), row(40, { agencyId: "b" }), row(41, { agencyId: "b" }), row(50)];
    expect(buildZones(rows, agencies, [], range)[0]!.agencies).toEqual([{ id: "a", name: "Agencia A", homes: 3, gapPct: 10 }, { id: "b", name: "", homes: 2, gapPct: null }]);
  });

  it("keeps apart a house, another barrio and a sale", () => {
    expect(buildZones([row(1), row(2, { propertyType: "casa" }), row(3, { zone: "rent|montevideo|union" }), row(4, { zone: "sale|montevideo|pocitos", operation: "sale" })], [], [], range)).toHaveLength(4);
  });
});
