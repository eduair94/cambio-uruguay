import { describe, expect, it } from "vitest";
import type { OpportunityListing } from "../../classes/propertyopportunities/types";
import type { PublicSaleListing } from "../../classes/propertysales/types";
import { buildPanel, type PanelListing } from "../../classes/propertypanel/rows";
import { dayOf } from "../../classes/propertypanel/spells";
import type { TimeModel } from "../../classes/propertypanel/time";

const NOW = "2026-12-30T12:00:00.000Z", TODAY = dayOf(NOW);
const advert = (id: string, over: Partial<PanelListing> = {}): PanelListing => ({
  id: `rent:infocasas:${id}`, listingId: `infocasas:${id}`, operation: "rent", source: "infocasas", page: `home-${id}`, url: `https://portal/${id}`, title: `Apartamento ${id}`,
  sellerName: `Agencia ${id}`, agencyKey: `infocasas:${id}`, owner: false, department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2,
  areaM2: 60, price: { amount: 1_000, currency: "USD" }, since: "2026-12-01", changes: 0, changedPct: null, lastPct: null, changedOn: null, live: true, ...over,
});
const rental = (row: PanelListing, over: Partial<OpportunityListing> = {}): OpportunityListing => ({
  id: row.id, operation: "rent", propertyKey: row.page, source: "infocasas", listingId: row.listingId, url: row.url, title: row.title, image: null, sellerName: row.sellerName,
  department: row.department, locality: "Montevideo", neighborhood: row.neighborhood, propertyType: "apartamento", bedrooms: row.bedrooms, bathrooms: 1,
  area: { value: row.areaM2!, basis: "built" }, price: row.price, expenses: null, lastSeen: NOW, publishedAt: null, description: "", parkingSpaces: null, furnished: null, ...over,
} as OpportunityListing);
const sale = (row: PanelListing, over: Partial<PublicSaleListing> = {}): PublicSaleListing => ({
  id: row.id, key: row.page, operation: "sale", source: "infocasas", listingId: row.listingId, url: row.url, title: row.title, description: "", image: null, images: [], sellerName: row.sellerName,
  sellerType: "inmobiliaria", department: row.department, locality: "Montevideo", neighborhood: row.neighborhood, propertyType: "apartamento", bedrooms: row.bedrooms, bathrooms: 1, parkingSpaces: null,
  price: row.price, expenses: null, areas: { built: row.areaM2, total: null, land: null, terrace: null, reported: null }, amenities: [], furnished: null, geo: null, conditions: [], lastSeen: NOW,
  publishedAt: null, firstSeen: null, ...over,
} as PublicSaleListing);
/** Twenty homes of twenty agencies that ask about 1.000. */
const market = (over: Partial<PanelListing> = {}) =>
  Array.from({ length: 20 }, (_, i) => advert(String(100 + i), { areaM2: 55 + (i % 10), price: { amount: 990 + i, currency: "USD" }, ...over }));

const model: TimeModel = { of: home => ({ fromWeeks: 3, halfWeeks: 9, toWeeks: null, tier: "normal", n: home.ageDays ?? -1, scope: "barrio", provisional: true }) };
const panel = (adverts: PanelListing[], over: Partial<Parameters<typeof buildPanel>[0]> = {}) => buildPanel({
  now: NOW, usdUyu: 40, adverts, rentals: adverts.filter(row => row.operation === "rent").map(row => rental(row)), sales: [], seasonal: [],
  time: {
    model, check: { n: 0, heldOutDays: 9, portals: [] }, today: TODAY, departures: 0, spells: [], range: { from: 0, to: TODAY - 11 }, learned: { portals: [], factors: [] },
    live: new Map(adverts.map(row => [row.listingId, { start: dayOf(row.since!), end: TODAY, gone: 0, source: row.source, department: "", neighborhood: "", propertyType: "", bedrooms: 2, gapPct: 0 }])),
  }, ...over,
});
const rowOf = (result: ReturnType<typeof buildPanel>, id: string) => result.rows.find(row => row.id === `rent:infocasas:${id}`)!;

describe("what the panel says of one advert", () => {
  it("compares it with what homes like it ask", () => {
    const row = rowOf(panel([...market(), advert("1", { price: { amount: 1_300, currency: "USD" } })]), "1");
    expect(row.estimate!.usd).toBeGreaterThan(960);
    expect(row.estimate!.usd).toBeLessThan(1_040);
    expect(row.estimate!.gapPct).toBeGreaterThan(24);
    expect(row).toMatchObject({ zone: "rent|montevideo|pocitos", priceUsd: 1_300, agencyId: "infocasas:1", agencyBasis: "named", since: "2026-12-01" });
  });

  it("does not let an agency be the market of its own adverts", () => {
    const own = Array.from({ length: 30 }, (_, i) => advert(String(500 + i), { agencyKey: "infocasas:9", sellerName: "Dueña del barrio", price: { amount: 2_000 + i, currency: "USD" }, title: `Unidad ${i}` }));
    const result = panel([...market(), ...own]);
    expect(rowOf(result, "500").estimate!.usd).toBeLessThan(1_040);
    // Nor of the ones it took down last week, which the estimate still learns from.
    const left = panel([...market(), ...own.map((row, i) => (i ? { ...row, live: false } : row))]);
    expect(rowOf(left, "500").estimate!.usd).toBeLessThan(1_040);
    expect(left.rows).toHaveLength(21);
    // The others do see them.
    expect(rowOf(result, "100").estimate!.usd).toBeGreaterThan(1_040);
  });

  it("hides its adverts without a name too, when a copy that left makes doubtful whose they are", () => {
    const own = Array.from({ length: 30 }, (_, i) => advert(String(500 + i), { agencyKey: "infocasas:9", sellerName: "Dueña del barrio", price: { amount: 2_000 + i, currency: "USD" }, title: `Unidad ${i}` }));
    const on = (source: string, sellerName: string, over: Partial<PanelListing> = {}) => own.slice(1).map(row => ({ ...row, id: `rent:${source}:${row.listingId}`, listingId: `${source}:${row.listingId}`, source, agencyKey: null, sellerName, ...over }));
    const unnamed = on("mercadolibre", "Mercado Libre"), gone = on("elpais", "Otra firma", { live: false });
    const learnt = [...market(), own[0]!, ...unnamed];
    const result = panel([...market(), ...own, ...unnamed, ...gone], { rentals: learnt.map(row => rental(row)) });
    expect(result.rows.find(row => row.id === unnamed[0]!.id)).toMatchObject({ agencyId: "infocasas:9", agencyBasis: "matched" });
    expect(rowOf(result, "500").estimate!.usd).toBeLessThan(1_040);
  });

  it("joins the names Google takes for one business", () => {
    const adverts = [...market(), advert("1", { sellerName: "Onex", agencyKey: "infocasas:7" }), advert("2", { source: "elpais", sellerName: "Onex Propiedades", agencyKey: null })];
    expect(panel(adverts).agencies.filter(row => /onex/i.test(row.name))).toHaveLength(2);
    const joined = panel(adverts, { places: new Map([["infocasas:7", "p"], ["elpais:onex-propiedades", "p"]]) });
    expect(joined.agencies.filter(row => /onex/i.test(row.name))).toHaveLength(1);
  });

  it("hides the same advert on another portal", () => {
    const one = advert("1", { price: { amount: 1_300, currency: "USD" }, title: "Luminoso frente al parque" });
    const other = { ...one, id: "rent:elpais:77", listingId: "elpais:77", source: "elpais", page: "home-77", agencyKey: null, sellerName: "Otra firma", areaM2: 63 };
    const row = rowOf(panel([...market(), one, other]), "1");
    expect(row.copies).toEqual(["rent:elpais:77"]);
    expect(row.estimate!.n).toBe(rowOf(panel([...market(), one]), "1").estimate!.n);
  });

  it("gives no estimate to what cannot be compared, and keeps the row", () => {
    const adverts = [...market(), advert("1", { bedrooms: null }), advert("2", { neighborhood: "" }), advert("3"), advert("4"), advert("5", { price: { amount: 90_000, currency: "USD" } })];
    const rentals = adverts.filter(row => row.id !== "rent:infocasas:3").map(row => rental(row, row.id === "rent:infocasas:4" ? { title: "Alquiler por temporada" } : {}));
    const result = panel(adverts, { rentals });
    // No bedrooms, no zone, a currency we inferred (the adapter leaves it out), by season, and a typo.
    for (const id of ["1", "2", "3", "4", "5"]) expect(rowOf(result, id).estimate, id).toBeNull();
    expect(result.rows).toHaveLength(adverts.length);
    expect(rowOf(result, "4").time).toBeNull();
  });

  it("counts the time from today and gives none to a sale nor an estimate to one off-plan", () => {
    const sales = market({ operation: "sale" }).map(row => ({ ...row, id: row.id.replace("rent", "sale"), price: { amount: row.price.amount * 150, currency: "USD" as const } }));
    const offPlan = { ...sales[0]!, id: "sale:infocasas:7", listingId: "infocasas:7", title: "En pozo" };
    const result = panel([...market(), ...sales, offPlan], { sales: [...sales.map(row => sale(row)), sale(offPlan, { conditions: ["project"] })] });
    expect(rowOf(result, "100").time).toMatchObject({ n: 29, halfWeeks: 9 });
    const bySale = new Map(result.rows.map(row => [row.id, row]));
    expect(bySale.get("sale:infocasas:101")).toMatchObject({ time: null, estimate: { n: expect.any(Number) } });
    expect(bySale.get("sale:infocasas:7")!.estimate).toBeNull();
    expect(result.meta.rows).toMatchObject({ rent: { total: 20, estimated: 20, timed: 20, withAgency: 20 }, sale: { total: 21, estimated: 20, timed: 0 } });
  });
});

it("compares a home whose currency was deduced, without learning from its price, and says so", () => {
  const sales = market({ operation: "sale" }).map(row => ({ ...row, id: row.id.replace("rent", "sale"), price: { amount: row.price.amount * 150, currency: "USD" as const } }));
  const wrong = Array.from({ length: 12 }, (_, i) => ({ ...sales[0]!, id: `sale:infocasas:${i}`, listingId: `infocasas:${i}`, agencyKey: `infocasas:x${i}`, title: `Otra ${i}`, price: { amount: 190_000 + i, currency: "USD" as const }, currencyInferred: true as const }));
  const estimate = (extra: typeof wrong) => panel([...sales, ...extra], { sales: [...sales.map(row => sale(row)), ...extra.map(row => sale(row, { currencyInferred: true }))] }).rows;
  const usual = estimate([]).find(row => row.id === sales[3]!.id)!, rows = estimate(wrong);
  expect(rows.find(row => row.id === sales[3]!.id)!.estimate).toEqual(usual.estimate);
  expect(usual).not.toHaveProperty("currencyInferred");
  expect(rows.find(row => row.id === "sale:infocasas:0")).toMatchObject({ currencyInferred: true, estimate: { gapPct: expect.any(Number) } });
});

it("joins the names a public page proves to be one agency", () => {
  const adverts = [...market(), advert("1", { source: "elpais", sellerName: "Loop", agencyKey: null }), advert("2", { source: "elpais", sellerName: "Loop SAS", agencyKey: null })];
  expect(panel(adverts).agencies.filter(row => /loop/i.test(row.name))).toHaveLength(2);
  expect(panel(adverts, { links: [{ a: "elpais:loop", b: "elpais:loop-sas", verdict: "same" }] }).agencies.filter(row => /loop/i.test(row.name))).toHaveLength(1);
});

it("the advert that stands for a home carries what happened to it on any of them", () => {
  const own = { page: "same", sellerName: "Acsa", agencyKey: "infocasas:9" }, [first, second] = [advert("1"), advert("2", { ...own, since: "2026-12-20", lastPct: -10, changedOn: "2026-12-22" })];
  const rows = panel([{ ...first!, ...own, since: "2026-11-01" }, second!]).rows;
  expect(rows.map(row => [row.lead, row.homeSince, row.homeLastPct, row.homeChangedOn])).toEqual([
    [true, "2026-11-01", -10, "2026-12-22"], [false, "2026-11-01", -10, "2026-12-22"],
  ]);
});

it("is late from one and a half times what half of its zone has been on offer", () => {
  // Half of the zone has 29 days: 43 is not late yet, 44 is.
  const rows = panel([...market(), advert("1", { since: "2026-11-17" }), advert("2", { since: "2026-11-16" })]).rows;
  const late = (id: string) => rows.find(row => row.id === `rent:infocasas:${id}`)!.late;
  expect([late("100"), late("1"), late("2")]).toEqual([false, false, true]);
});
