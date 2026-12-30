import { describe, expect, it } from "vitest";
import type { OpportunityListing } from "../../classes/propertyopportunities/types";
import type { PublicSaleListing } from "../../classes/propertysales/types";
import { rentFeatures, rentObservations, saleObservations, summerZones } from "../../classes/propertyyield/observations";
import type { SeasonalRentalListing } from "../../classes/propertyyield/types";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");
const rental = (id: string, over: Partial<OpportunityListing> = {}): OpportunityListing => ({
  id: `rent:infocasas:${id}`, operation: "rent", propertyKey: `p${id}`, source: "infocasas", listingId: `infocasas:${id}`, url: `https://example.com/${id}`,
  title: "Apartamento", image: null, sellerName: "Acsa", department: "Maldonado", locality: "Punta del Este", neighborhood: "Roosevelt",
  propertyType: "apartamento", bedrooms: 2, bathrooms: 1, area: { value: 60, basis: "reported" }, price: { amount: 40_000, currency: "UYU" }, expenses: null,
  lastSeen: "2026-12-29T00:00:00.000Z", publishedAt: null, description: "", parkingSpaces: 1, furnished: null, ...over,
} as OpportunityListing);
const holiday = (id: number): SeasonalRentalListing => ({
  id: `s${id}`, department: "Maldonado", locality: "Punta del Este", neighborhood: "Roosevelt", lastSeen: "2026-12-20T00:00:00.000Z",
} as SeasonalRentalListing);
const NO_SUMMER = new Map<string, number>();

describe("the rentals the asking model learns from", () => {
  it("leaves out a summer rental, and in a summer zone the one that does not say it is for the year", () => {
    expect(rentObservations([rental("1", { title: "Alquiler por temporada" })], NO_SUMMER, NOW, 40)).toEqual([]);
    const summer = summerZones([1, 2, 3, 4, 5].map(holiday), NOW);
    const ids = rentObservations([rental("1"), rental("2", { title: "Alquiler anual" })], summer, NOW, 40).map(row => row.id);
    expect(ids).toEqual(["p2"]);
    // Four adverts are not yet a summer market.
    expect(rentObservations([rental("1")], summerZones([1, 2, 3, 4].map(holiday), NOW), NOW, 40)).toHaveLength(1);
  });

  it("takes one advert per property, the latest, in dollars", () => {
    const rows = [rental("1", { price: { amount: 44_000, currency: "UYU" } }), rental("1", { lastSeen: "2026-12-10T00:00:00.000Z" })];
    expect(rentObservations(rows, NO_SUMMER, NOW, 40)).toMatchObject([{ id: "p1", askUsd: 1_100, seller: "Acsa" }]);
  });

  it("drops an advert unseen for a month, without bedrooms or without price", () => {
    const rows = [rental("1", { lastSeen: "2026-11-20T00:00:00.000Z" }), rental("2", { bedrooms: null }), rental("3", { price: { amount: 0, currency: "UYU" } })];
    expect(rentObservations(rows, NO_SUMMER, NOW, 40)).toEqual([]);
  });

  it("describes a home the same way to learn from it and to estimate it", () => {
    const row = rental("1", { description: "A estrenar, con garaje" });
    expect(rentObservations([row], NO_SUMMER, NOW, 40)[0]).toMatchObject(rentFeatures(row, 2));
    expect(rentFeatures(row, 2)).toMatchObject({ areaM2: 60, garage: true, brandNew: true, furnished: false });
  });
});

describe("the homes for sale the asking model learns from", () => {
  const sale = (key: string, conditions: PublicSaleListing["conditions"] = []): PublicSaleListing => ({
    key, title: "Apartamento", description: "", sellerName: "Acsa", department: "Montevideo", locality: "Montevideo", neighborhood: "Pocitos",
    propertyType: "apartamento", bedrooms: 2, bathrooms: 1, parkingSpaces: null, price: { amount: 200_000, currency: "USD" },
    areas: { built: 60, total: null, land: null, terrace: null, reported: null }, geo: null, conditions,
  } as unknown as PublicSaleListing);

  it("takes finished homes only: one off plan, rented out or to renovate asks another price", () => {
    const rows = [sale("ok"), sale("pozo", ["project"]), sale("tenant", ["occupied"]), sale("old", ["needs_renovation"]), sale("parking", ["optional_parking"])];
    expect(saleObservations(rows, 40).map(row => row.id)).toEqual(["ok", "parking"]);
  });
});
