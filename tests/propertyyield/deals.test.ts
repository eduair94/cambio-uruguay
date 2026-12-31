import { describe, expect, it } from "vitest";
import { DEAL_POLICY, rentalDeals, type RentEvidence } from "../../classes/propertyyield/deals";
import type { AskingEstimate } from "../../classes/propertyyield/askingModel";
import type { AnnualRentEstimate, SaleRentability } from "../../classes/propertyyield/types";
import type { PublicSaleListing } from "../../classes/propertysales/types";

const NOW = Date.parse("2026-12-27T12:00:00.000Z");
const PRICE = 120_000;
interface Case { row?: Partial<PublicSaleListing>; annual?: Partial<AnnualRentEstimate>; own?: Partial<RentEvidence>; asking?: Partial<AskingEstimate> | null; priceUsd?: number }

const sale = (key: string, overrides: Partial<PublicSaleListing> = {}) => ({
  key, title: "Apartamento en venta", description: "", department: "Montevideo", locality: "Montevideo", neighborhood: "Pocitos",
  propertyType: "apartamento", bedrooms: 2, bathrooms: 1, conditions: [], lastSeen: "2026-12-27T03:00:00.000Z",
  areas: { built: 60, total: null, land: null, terrace: null, reported: null }, ...overrides,
} as unknown as PublicSaleListing);
/** One percent a year for each 100 dollars of rent: easy to follow. */
const evidence = (overrides: Partial<RentEvidence> = {}): RentEvidence => ({ effectiveN: 20, typicalAreaM2: 60, expensesUsd: 50, net: rent => rent / 100, ...overrides });
const estimate = (annual: Partial<AnnualRentEstimate> = {}, priceUsd = PRICE) => ({
  version: 2, priceUsd, usdUyu: 40, season: null, pricePosition: null, deal: null,
  annual: { rentUsd: 700, lowUsd: 600, highUsd: 800, n: 30, scope: "barrio", errorPct: 11, summerMarket: false, grossPct: 7, netPct: 7, declaredRentUsd: null, comparables: [], ...annual },
} as SaleRentability);

/** Nine homes that leave 5 %, and the one under test. */
function run(...cases: Case[]) {
  const rows = Array.from({ length: 9 }, (_, index) => sale(`usual${index}`, { bathrooms: index }));
  const estimates = new Map(rows.map(row => [row.key, estimate({ rentUsd: 500, lowUsd: 420, highUsd: 580, netPct: 5 })]));
  const known = new Map(rows.map(row => [row.key, evidence()]));
  const asking = new Map<string, Partial<AskingEstimate> | null | undefined>();
  cases.forEach((item, index) => {
    const row = sale(`case${index}`, item.row);
    rows.push(row);
    estimates.set(row.key, estimate(item.annual, item.priceUsd));
    known.set(row.key, evidence(item.own));
    asking.set(row.key, item.asking);
  });
  return rentalDeals(rows, estimates, known, row => {
    const own = asking.get(row.key);
    return own === null ? null : ({ usd: 130_000, scope: "barrio", typicalAreaM2: 60, ...own } as AskingEstimate);
  }, NOW);
}
const only = (item: Case) => run(item).get("case0");

describe("rentalDeals", () => {
  it("asks that the bottom of the range leave more than the usual home of the zone", () => {
    expect(only({})).toEqual({ score: 6, rentUsd: 600, basis: "lowest", zonePct: 5, zoneN: 10, zoneScope: "barrio", priceGapPct: 8, warnings: [] });
    expect(only({ annual: { lowUsd: 490 } })).toBeUndefined();
    expect(run({}).size).toBe(1);
    // A price whose currency we deduced is no opportunity, however good it looks.
    expect(only({ row: { currencyInferred: true } })).toBeUndefined();
  });

  it("uses what the tenant pays when the advert says it, unless it is more than the range", () => {
    expect(only({ annual: { declaredRentUsd: 650 } })).toMatchObject({ rentUsd: 650, basis: "declared", warnings: ["tenant_inside"] });
    expect(only({ annual: { declaredRentUsd: 450 } })).toBeUndefined();
    expect(only({ annual: { declaredRentUsd: 1200 } })).toMatchObject({ rentUsd: 600, basis: "lowest", warnings: ["tenant_inside"] });
  });

  it("leaves out an occupied home that does not say what it pays", () => {
    expect(only({ row: { conditions: ["occupied"] } })).toBeUndefined();
    expect(only({ row: { conditions: ["occupied"] }, annual: { declaredRentUsd: 650 } })).toBeDefined();
  });

  it("leaves out thin, wide or far-fetched estimates", () => {
    const out: Case[] = [
      { annual: { n: DEAL_POLICY.minimumComparables - 1 } }, { own: { effectiveN: 5 } }, { annual: { scope: "departamento" } },
      { annual: { highUsd: 1400 } }, { own: { typicalAreaM2: 30 } }, { own: { typicalAreaM2: null } }, { asking: null }, { asking: { scope: "departamento" } },
      { row: { areas: { built: null, total: null, land: null, terrace: null, reported: null } } },
    ];
    for (const item of out) expect(only(item), JSON.stringify(item)).toBeUndefined();
  });

  it("leaves out homes that cannot be let as they are, misfiled, gone, or eaten by their expenses", () => {
    const out: Case[] = [
      { row: { conditions: ["needs_renovation"] } }, { row: { conditions: ["project"] } }, { row: { description: "Casa a terminar" } },
      { row: { title: "Apartamento en Malvín" } }, { row: { lastSeen: "2026-12-10T00:00:00.000Z" } }, { own: { expensesUsd: 500 } },
    ];
    for (const item of out) expect(only(item), JSON.stringify(item)).toBeUndefined();
  });

  it("reads a price far below its peers as something to find out, and half of it as an error", () => {
    expect(only({ asking: { usd: 170_000 } })).toMatchObject({ priceGapPct: 29, warnings: ["price_far_below"] });
    expect(only({ asking: { usd: 260_000 } })).toBeUndefined();
  });

  it("says what to look at before calling", () => {
    expect(only({ own: { expensesUsd: null } })!.warnings).toEqual(["expenses_unknown"]);
    expect(only({ own: { expensesUsd: 250 } })!.warnings).toEqual(["expenses_high"]);
    expect(only({ row: { conditions: ["extra_purchase_costs"], lastSeen: "2026-12-21T00:00:00.000Z" }, annual: { summerMarket: true } })!.warnings)
      .toEqual(["summer_market", "extra_purchase_costs", "seen_days_ago"]);
  });

  it("lists once a home that two agencies offer", () => {
    expect([...run({}, {}).keys()]).toEqual(["case0"]);
    expect(run({}, { row: { bedrooms: 3 } }).size).toBe(2);
  });

  it("falls back to the department where the neighbourhood has few adverts, if that has enough", () => {
    expect(only({ row: { neighborhood: "Goes" } })).toBeUndefined();
    const goes = run(...Array.from({ length: 12 }, (_, index) => ({ row: { neighborhood: `Barrio ${index}` }, annual: { netPct: 5 } })));
    expect(goes.get("case0")).toMatchObject({ zoneScope: "departamento", zoneN: 21 });
  });
});
