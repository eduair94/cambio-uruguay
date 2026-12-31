import { describe, expect, it } from "vitest";
import { banded, buildYieldModel, quantile, validationRows, YIELD_POLICY } from "../../classes/propertyyield/estimate";
import { rentalTerm, saleFeatures } from "../../classes/propertyyield/observations";
import { seasonalHarvestRefusal, yieldSnapshotRefusal } from "../../classes/propertyyield/store";
import type { OpportunityListing } from "../../classes/propertyopportunities/types";
import type { PublicSaleListing } from "../../classes/propertysales/types";
import type { PropertyYieldSnapshot, SeasonalRentalListing, SeasonZoneRow } from "../../classes/propertyyield/types";

const NOW = "2026-12-06T12:00:00.000Z";
const USD_UYU = 40;

const rental = (index: number, overrides: Partial<OpportunityListing> = {}): OpportunityListing => ({
  id: `rent:infocasas:${index}`,
  operation: "rent",
  propertyKey: `p${index}`,
  source: "infocasas",
  listingId: `infocasas:${index}`,
  url: `https://example.com/${index}`,
  title: "Apartamento",
  image: null,
  sellerName: `Inmobiliaria ${index % 4}`,
  department: "Montevideo",
  locality: "Montevideo",
  neighborhood: "Pocitos",
  propertyType: "apartamento",
  bedrooms: 2,
  bathrooms: 1,
  area: null,
  price: { amount: 1000 + index * 10, currency: "USD" },
  expenses: null,
  lastSeen: "2026-12-01T00:00:00.000Z",
  publishedAt: null,
  description: "",
  parkingSpaces: null,
  furnished: null,
  ...overrides,
} as OpportunityListing);

const sale = (index: number, overrides: Partial<PublicSaleListing> = {}): PublicSaleListing => ({
  sellerType: "agency",
  key: `infocasas-${index}`,
  id: `sale:infocasas:${index}`,
  operation: "sale",
  source: "infocasas",
  listingId: `infocasas:${index}`,
  url: `https://example.com/s/${index}`,
  title: "Apartamento en venta",
  description: "",
  image: null,
  images: [],
  sellerName: `Vendedor ${index}`,
  department: "Montevideo",
  locality: "Montevideo",
  neighborhood: "Pocitos",
  propertyType: "apartamento",
  bedrooms: 2,
  bathrooms: 1,
  parkingSpaces: null,
  price: { amount: 200_000 + index * 1000, currency: "USD" },
  expenses: null,
  areas: { built: null, total: null, land: null, terrace: null, reported: null },
  amenities: [],
  furnished: null,
  geo: null,
  conditions: [],
  lastSeen: NOW,
  publishedAt: null,
  firstSeen: null,
  ...overrides,
} as PublicSaleListing);

const seasonal = (index: number, january: number, overrides: Partial<SeasonalRentalListing> = {}): SeasonalRentalListing => ({
  id: `seasonal:infocasas:${index}`,
  source: "infocasas",
  listingId: `infocasas:${index}`,
  url: `https://example.com/t/${index}`,
  sellerName: `Agencia ${index % 3}`,
  department: "Maldonado",
  locality: "Punta del Este",
  neighborhood: "La Barra",
  propertyType: "apartamento",
  bedrooms: 2,
  bathrooms: 2,
  area: null,
  guests: 6,
  seasons: [{ key: "enero", days: 31, usd: january, begins: "2027-01-01" }],
  lastSeen: "2026-12-05T00:00:00.000Z",
  ...overrides,
});

describe("quantile / banded", () => {
  it("interpolates and drops values beyond the cohort's own band", () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(banded([1000, 1100, 1200, 1300, 90_000, 5])).toEqual([1000, 1100, 1200, 1300]);
  });
});

describe("buildYieldModel: year-round", () => {
  const rentals = Array.from({ length: 10 }, (_, index) => rental(index));
  const sales = Array.from({ length: 10 }, (_, index) => sale(index));
  const model = buildYieldModel({ rentals, seasonal: [], sales, now: NOW, usdUyu: USD_UYU });

  it("estimates rent from the comparable adverts, with its range, its yields and who they are", () => {
    const result = model.rentabilityOf(sale(0))!, annual = result.annual!;
    expect(annual).toMatchObject({ n: 10, scope: "barrio", summerMarket: false, declaredRentUsd: null });
    expect(Math.abs(annual.rentUsd - 1045)).toBeLessThanOrEqual(2);
    expect(annual.lowUsd).toBeLessThan(annual.rentUsd);
    expect(annual.highUsd).toBeGreaterThan(annual.rentUsd);
    expect(annual.grossPct).toBeCloseTo(1200 * annual.rentUsd / 200_000, 1);
    expect(annual.netPct).toBeLessThan(annual.grossPct);
    expect(annual.comparables).toHaveLength(YIELD_POLICY.comparables);
    expect(rentals.map(row => row.propertyKey)).toEqual(expect.arrayContaining(annual.comparables.map(item => item.key)));
    expect(result.season).toBeNull();
  });

  it("keeps the rent its tenant pays apart from the estimate, and drops one that cannot be", () => {
    const says = (description: string) => model.rentabilityOf(sale(0, { description }))!.annual!;
    const told = says("Se vende con renta, alquilado en $ 36.000 por mes");
    expect(told.declaredRentUsd).toBe(900);
    expect(told.rentUsd).toBe(says("").rentUsd);
    expect(says("Alquilado en U$S 5.000").declaredRentUsd).toBeNull();
  });

  it("never mixes bedrooms, types or zones", () => {
    expect(model.rentabilityOf(sale(1, { bedrooms: 3 }))).toBeNull();
    expect(model.rentabilityOf(sale(1, { propertyType: "casa" }))).toBeNull();
    expect(model.rentabilityOf(sale(1, { neighborhood: "Carrasco" }))).toBeNull();
  });

  it("does not estimate homes to renovate or not yet built", () => {
    expect(model.rentabilityOf(sale(1, { conditions: ["needs_renovation"] }))).toBeNull();
    expect(model.rentabilityOf(sale(1, { conditions: ["project"] }))).toBeNull();
    expect(model.rentabilityOf(sale(1, { conditions: ["occupied"] }))).not.toBeNull();
  });

  it("withholds estimates outside the plausible gross band", () => {
    expect(YIELD_POLICY.grossBand).toEqual([1, 12]);
    expect(model.rentabilityOf(sale(1, { price: { amount: 95_000, currency: "USD" } }))).toBeNull();
    expect(model.rentabilityOf(sale(1, { price: { amount: 5_000_000, currency: "USD" } }))).toBeNull();
    expect(model.rentabilityOf(sale(1, { price: { amount: 30_000, currency: "USD" } }))).toBeNull();
  });

  it("needs enough adverts and enough publishers", () => {
    const few = buildYieldModel({ rentals: rentals.slice(0, 5), seasonal: [], sales, now: NOW, usdUyu: USD_UYU });
    expect(few.rentabilityOf(sale(0))).toBeNull();
    const oneSeller = buildYieldModel({ rentals: rentals.map(row => ({ ...row, sellerName: "Única" })), seasonal: [], sales, now: NOW, usdUyu: USD_UYU });
    expect(oneSeller.rentabilityOf(sale(0))).toBeNull();
  });

  it("ignores stale rentals and counts a property listed twice once", () => {
    const stale = rentals.map(row => ({ ...row, lastSeen: "2026-10-01T00:00:00.000Z" }));
    expect(buildYieldModel({ rentals: stale, seasonal: [], sales, now: NOW, usdUyu: USD_UYU }).rentabilityOf(sale(0))).toBeNull();
    const duplicated = [...rentals, ...rentals.map(row => ({ ...row, id: `${row.id}-ml` }))];
    expect(buildYieldModel({ rentals: duplicated, seasonal: [], sales, now: NOW, usdUyu: USD_UYU }).rentabilityOf(sale(0))!.annual!.n).toBe(10);
  });

  it("converts peso rents with the day's rate", () => {
    const pesos = rentals.map(row => ({ ...row, price: { amount: row.price.amount * USD_UYU, currency: "UYU" as const } }));
    expect(buildYieldModel({ rentals: pesos, seasonal: [], sales, now: NOW, usdUyu: USD_UYU }).rentabilityOf(sale(0))!.annual!.rentUsd).toBe(model.rentabilityOf(sale(0))!.annual!.rentUsd);
  });

  it("marks a price above the 90th percentile of clean comparable sales", () => {
    const priced = buildYieldModel({ rentals, seasonal: [], sales, now: NOW, usdUyu: USD_UYU });
    expect(priced.rentabilityOf(sale(99, { price: { amount: 300_000, currency: "USD" } }))!.pricePosition).toBe("premium");
    expect(priced.rentabilityOf(sale(99, { price: { amount: 150_000, currency: "USD" } }))!.pricePosition).toBe("below");
    expect(priced.rentabilityOf(sale(5))!.pricePosition).toBeNull();
  });
});

describe("buildYieldModel: opportunities", () => {
  const surface = (built: number) => ({ built, total: null, land: null, terrace: null, reported: null });
  const rentals = Array.from({ length: 30 }, (_, index) => rental(index, { area: { value: 60, basis: "built" }, price: { amount: 1000 + index, currency: "USD" } }));
  const sales = Array.from({ length: 30 }, (_, index) => sale(index, { areas: surface(60), lastSeen: "2026-12-05T00:00:00.000Z" }));

  it("marks the advert that leaves more than its zone even at the bottom of the range, and only it", () => {
    const bargain = sale(500, { areas: surface(60), lastSeen: "2026-12-05T00:00:00.000Z", price: { amount: 150_000, currency: "USD" } });
    const model = buildYieldModel({ rentals, seasonal: [], sales: [...sales, bargain], now: NOW, usdUyu: USD_UYU });
    const found = [...model.estimates()].filter(([, row]) => row.deal);
    expect(found.map(([key]) => key)).toEqual([bargain.key]);
    const { annual, deal } = found[0]![1];
    expect(deal).toMatchObject({ basis: "lowest", rentUsd: annual!.lowUsd, zoneScope: "barrio" });
    expect(deal!.score).toBeGreaterThan(deal!.zonePct);
    expect(deal!.score).toBeLessThan(annual!.netPct);
    expect(model.snapshot(null).coverage.deals).toBe(1);
  });
});

describe("buildYieldModel: summer season", () => {
  const sales = Array.from({ length: 10 }, (_, index) => sale(index, { department: "Maldonado", locality: "Punta del Este", neighborhood: "La Barra" }));
  const summer = Array.from({ length: 8 }, (_, index) => seasonal(index, 8000 + index * 100));

  it("estimates January as a share of the price and the januaries to recover it", () => {
    const model = buildYieldModel({ rentals: [], seasonal: summer, sales, now: NOW, usdUyu: USD_UYU });
    const result = model.rentabilityOf(sales[0]!)!;
    expect(result.annual).toBeNull();
    expect(result.season).toMatchObject({ januaryUsd: 8350, scope: "barrio", n: 8 });
    expect(result.season!.januaryPct).toBeCloseTo(100 * 8350 / 200_000, 2);
    expect(result.season!.januaries).toBeCloseTo(200_000 / 8350, 1);
  });

  it("never uses the department as a summer zone and drops stale summers", () => {
    const noBarrio = sales.map(row => ({ ...row, neighborhood: "", locality: "" }));
    expect(buildYieldModel({ rentals: [], seasonal: summer, sales: noBarrio, now: NOW, usdUyu: USD_UYU }).rentabilityOf(noBarrio[0]!)).toBeNull();
    const stale = summer.map(row => ({ ...row, lastSeen: "2026-09-01T00:00:00.000Z" }));
    expect(buildYieldModel({ rentals: [], seasonal: stale, sales, now: NOW, usdUyu: USD_UYU }).rentabilityOf(sales[0]!)).toBeNull();
    expect(YIELD_POLICY.minimumSeason.departamento).toBe(Infinity);
  });

  it("publishes zone rows and the InfoCasas validation in the snapshot", () => {
    const snapshot = buildYieldModel({ rentals: [], seasonal: summer, sales, now: NOW, usdUyu: USD_UYU }).snapshot("2026-12-05T00:00:00.000Z");
    expect(snapshot.seasonZones).toHaveLength(1);
    expect(snapshot.seasonZones[0]).toMatchObject({ neighborhood: "La Barra", bedrooms: 2, seasonN: 8, saleN: 10 });
    expect(snapshot.coverage).toEqual({ withAnnual: 0, withSeason: 10, deals: 0 });
    const laBarra = snapshot.validation.find(row => row.id === "la-barra-apartments")!;
    expect(laBarra.reportedPct).toBe(5.1);
    expect(laBarra.ourPct).toBeCloseTo(snapshot.seasonZones[0]!.januaryPct, 2);
  });
});

describe("validationRows", () => {
  it("weights each zone by its sale adverts and keeps Punta del Este to its own neighbourhoods", () => {
    const row = (neighborhood: string, januaryPct: number, saleN: number): SeasonZoneRow => ({
      department: "Maldonado", locality: "Punta del Este", neighborhood, propertyType: "apartamento", bedrooms: 2,
      saleN, saleMedianUsd: 200_000, seasonN: 5, januaryMedianUsd: 8000, januaryPct, januaries: 25,
      februaryMedianUsd: null, reveillonMedianUsd: null,
    });
    const rows = validationRows([], [row("La Barra", 5, 30), row("Playa Brava", 3, 10), row("Piriápolis", 9, 100)]);
    expect(rows.find(item => item.id === "pde-january")!.ourPct).toBe(4.5);
    expect(rows.find(item => item.id === "montevideo-annual")!.ourPct).toBeNull();
  });
});

describe("refusals", () => {
  const harvest = (listings: number, failedPages = 0) => ({
    ok: listings > 0, readAt: NOW, listings: Array.from({ length: listings }, (_, index) => seasonal(index, 8000)),
    coverage: { pagesRead: 100, pagesRequested: 100 + failedPages, failedPages, capped: false, advertised: {} },
  });
  it("refuses empty, failing, collapsed or older seasonal reads", () => {
    expect(seasonalHarvestRefusal(harvest(0), null)).toMatch(/no priced/);
    expect(seasonalHarvestRefusal(harvest(10, 50), null)).toMatch(/failed/);
    const previous = { key: "infocasas" as const, readAt: NOW, observed: 1000, pagesRead: 100, failedPages: 0, capped: false };
    expect(seasonalHarvestRefusal(harvest(100), previous)).toMatch(/collapsed/);
    expect(seasonalHarvestRefusal(harvest(900), { ...previous, readAt: "2027-01-01T00:00:00.000Z" })).toMatch(/older/);
    expect(seasonalHarvestRefusal(harvest(900), previous)).toBeNull();
  });
  it("refuses a yield snapshot whose zones collapsed", () => {
    const snapshot = (zones: number, generatedAt = NOW) => ({
      key: "uy", version: 1, generatedAt, usdUyu: USD_UYU, seasonalReadAt: null,
      inputs: { sales: 0, annualRentals: 0, seasonalRentals: 0 },
      annualZones: Array.from({ length: zones }, () => ({})), seasonZones: [], validation: [], coverage: { withAnnual: 0, withSeason: 0 },
    }) as unknown as PropertyYieldSnapshot;
    expect(yieldSnapshotRefusal(snapshot(5), snapshot(100))).toMatch(/collapsed/);
    expect(yieldSnapshotRefusal(snapshot(100, "2026-01-01T00:00:00.000Z"), snapshot(100))).toMatch(/Newer/);
    expect(yieldSnapshotRefusal(snapshot(90), snapshot(100))).toBeNull();
  });
});

describe("rentalTerm and summer zones", () => {
  it("reads the term the advert states, ignoring building copy", () => {
    expect(rentalTerm("Alquiler anual en Torre Lobos")).toBe("annual");
    expect(rentalTerm("Garantía ANDA o Porto Seguro")).toBe("annual");
    expect(rentalTerm("Hermoso apartamento en alquiler temporal, enero y febrero")).toBe("season");
    expect(rentalTerm("Anual o temporada, consultar")).toBe("both");
    expect(rentalTerm("Amenities para disfrutar todo el año, seguridad permanente")).toBe("none");
    expect(rentalTerm("Disponible a partir de febrerito")).toBe("none");
  });

  it("in a zone with a summer market, only adverts that say anual count as year-round", () => {
    const zone = { department: "Maldonado", locality: "Punta del Este", neighborhood: "Playa Brava" };
    const summer = Array.from({ length: 6 }, (_, index) => seasonal(index, 9000, zone));
    const silent = Array.from({ length: 8 }, (_, index) => rental(index, { ...zone, price: { amount: 4000 + index, currency: "USD" } }));
    const annual = Array.from({ length: 8 }, (_, index) => rental(100 + index,
      { ...zone, title: "Alquiler anual", price: { amount: 1500 + index * 10, currency: "USD" } }));
    const sales = Array.from({ length: 10 }, (_, index) => sale(index, zone));
    const model = buildYieldModel({ rentals: [...silent, ...annual], seasonal: summer, sales, now: NOW, usdUyu: USD_UYU });
    expect(model.rentabilityOf(sales[0]!)!.annual).toMatchObject({ n: 8, summerMarket: true });
    expect(Math.abs(model.rentabilityOf(sales[0]!)!.annual!.rentUsd - 1535)).toBeLessThanOrEqual(3);
    // Without a summer market every advert counts (a dearer home keeps the mixed median inside the band).
    const dear = sales.map(row => ({ ...row, price: { amount: 400_000, currency: "USD" as const } }));
    const inland = buildYieldModel({ rentals: [...silent, ...annual], seasonal: [], sales: dear, now: NOW, usdUyu: USD_UYU });
    expect(inland.rentabilityOf(dear[0]!)!.annual!.n).toBe(16);
  });

  it("drops adverts that name the season everywhere", () => {
    const rentals = Array.from({ length: 10 }, (_, index) => rental(index, { title: "Alquiler por temporada" }));
    const sales = Array.from({ length: 10 }, (_, index) => sale(index));
    expect(buildYieldModel({ rentals, seasonal: [], sales, now: NOW, usdUyu: USD_UYU }).rentabilityOf(sales[0]!)).toBeNull();
  });
});

describe("the home a sale advert describes", () => {
  it("does not count a garage that is sold apart", () => {
    const withGarage = sale(1, { description: "Con cochera fija", parkingSpaces: 1 });
    expect(saleFeatures(withGarage, 2).garage).toBe(true);
    expect(saleFeatures({ ...withGarage, conditions: ["optional_parking"] }, 2).garage).toBe(false);
  });
});
