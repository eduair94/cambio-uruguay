import { describe, expect, it } from "vitest";
import {
  februaryOf, harvestSeasonalInfoCasas, januaryOf, readSeasonalPage, readSeasons, seasonalPageUrl, toSeasonalListing,
} from "../../classes/propertyyield/seasonalSource";

const NOW = new Date("2026-12-06T12:00:00.000Z");
const season = (slug: string, days: number, begin: string, end: string, price: number, currency = "U$S") =>
  ({ slug, days_amount: days, date_begin: begin, date_end: end, rental_data: { price, currency: { name: currency } } });

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 123456,
  operation_type_id: 4,
  title: "Apartamento en La Barra",
  link: "/apartamento-en-la-barra/123456",
  active: true,
  property_type: { name: "Apartamento" },
  bedrooms: 2,
  bathrooms: 2,
  m2Built: 80,
  guests: 6,
  owner: { name: "Inmobiliaria Costa" },
  locations: { state: [{ name: "Maldonado" }], city: [{ name: "Punta del Este" }], neighbourhood: [{ name: "La Barra" }] },
  seasons: [season("enero", 31, "2027-01-01", "2027-01-31", 9000), season("febrero", 28, "2027-02-01", "2027-02-28", 5000)],
  ...overrides,
});

const page = (rows: unknown[], currentPage = 1, lastPage = 1, hasMorePages = false) =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { fetchResult: { searchFast: { data: rows, paginatorInfo: { currentPage, lastPage, total: rows.length, hasMorePages } } } } },
  })}</script></html>`;

describe("seasonalPageUrl", () => {
  it("builds the newest-first list of a department and type", () => {
    expect(seasonalPageUrl("apartamentos", "Maldonado", 1)).toBe("https://www.infocasas.com.uy/alquiler-temporal/apartamentos/maldonado?order=3");
    expect(seasonalPageUrl("casas", "Rocha", 3)).toBe("https://www.infocasas.com.uy/alquiler-temporal/casas/rocha/pagina3?order=3");
  });
  it("refuses departments outside the list (Treinta y Tres would hit robots.txt's -y- rule)", () => {
    expect(() => seasonalPageUrl("casas", "Treinta y Tres", 1)).toThrow();
    expect(() => seasonalPageUrl("casas", "Maldonado", 0)).toThrow();
  });
});

describe("readSeasons", () => {
  it("keeps current dollar periods and drops pesos, placeholders and old summers", () => {
    const seasons = readSeasons([
      season("enero", 31, "2027-01-01", "2027-01-31", 9000),
      season("febrero", 28, "2027-02-01", "2027-02-28", 300000, "$"),
      season("carnaval", 5, "2027-02-08", "2027-02-12", 1),
      season("reveillon", 13, "2025-12-25", "2026-01-06", 6000),
      season("unknown", 31, "2027-01-01", "2027-01-31", 9000),
    ], NOW);
    expect(seasons.map(item => item.key)).toEqual(["enero"]);
  });
  it("keeps the newest summer when a key repeats", () => {
    const seasons = readSeasons([
      season("enero", 31, "2026-01-01", "2026-01-31", 7000),
      season("enero", 31, "2027-01-01", "2027-01-31", 8000),
    ], NOW);
    expect(seasons).toEqual([{ key: "enero", days: 31, usd: 8000, begins: "2027-01-01" }]);
  });
  it("drops a period priced below half of the advert's own January per day", () => {
    const seasons = readSeasons([
      season("enero", 31, "2027-01-01", "2027-01-31", 24800),
      season("reveillon", 13, "2026-12-25", "2027-01-06", 800),
      season("febrero", 28, "2027-02-01", "2027-02-28", 12000),
    ], NOW);
    expect(seasons.map(item => item.key)).toEqual(["enero", "febrero"]);
  });
});

describe("januaryOf / februaryOf", () => {
  it("uses the whole month, else both fortnights, never one fortnight alone", () => {
    expect(januaryOf([{ key: "enero", days: 31, usd: 9000, begins: "2027-01-01" }])).toBe(9000);
    expect(januaryOf([
      { key: "pqenero", days: 15, usd: 5000, begins: "2027-01-01" },
      { key: "sqenero", days: 16, usd: 4000, begins: "2027-01-16" },
    ])).toBe(9000);
    expect(januaryOf([{ key: "pqenero", days: 15, usd: 5000, begins: "2027-01-01" }])).toBeNull();
    expect(februaryOf([{ key: "febrero", days: 28, usd: 4000, begins: "2027-02-01" }])).toBe(4000);
  });
});

describe("toSeasonalListing", () => {
  it("projects an InfoCasas temporary advert", () => {
    const listing = toSeasonalListing(row(), NOW.toISOString(), NOW)!;
    expect(listing).toMatchObject({
      id: "seasonal:infocasas:123456", department: "Maldonado", locality: "Punta del Este", neighborhood: "La Barra",
      propertyType: "apartamento", bedrooms: 2, area: 80, sellerName: "Inmobiliaria Costa",
      url: "https://www.infocasas.com.uy/apartamento-en-la-barra/123456",
    });
    expect(listing.seasons.map(item => item.key)).toEqual(["enero", "febrero"]);
  });
  it("rejects other operations, foreign links, unknown types and adverts without a current price", () => {
    expect(toSeasonalListing(row({ operation_type_id: 1 }), NOW.toISOString(), NOW)).toBeNull();
    expect(toSeasonalListing(row({ link: "https://evil.example/123456" }), NOW.toISOString(), NOW)).toBeNull();
    expect(toSeasonalListing(row({ property_type: { name: "Terreno" } }), NOW.toISOString(), NOW)).toBeNull();
    expect(toSeasonalListing(row({ seasons: [] }), NOW.toISOString(), NOW)).toBeNull();
  });
});

describe("readSeasonalPage", () => {
  it("reads rows and the paginator, and refuses a page without one", () => {
    expect(readSeasonalPage(page([row()], 1, 4, true))).toMatchObject({ currentPage: 1, lastPage: 4, hasMorePages: true });
    expect(readSeasonalPage("<html></html>")).toBeNull();
  });
});

describe("harvestSeasonalInfoCasas", () => {
  it("reads every list round robin and stops at the last page", async () => {
    const urls: string[] = [];
    const result = await harvestSeasonalInfoCasas({
      departments: ["Maldonado"],
      now: () => NOW,
      fetchPage: async url => {
        urls.push(url);
        const type = url.includes("/casas/") ? "Casa" : "Apartamento";
        const pageNumber = Number(/pagina(\d+)/.exec(url)?.[1] || 1);
        return page([row({ id: (type === "Casa" ? 9000 : 1000) + pageNumber, link: `/x/${(type === "Casa" ? 9000 : 1000) + pageNumber}`,
          property_type: { name: type } })], pageNumber, 2, pageNumber < 2);
      },
    });
    expect(result.ok).toBe(true);
    expect(result.listings).toHaveLength(4);
    expect(urls.map(url => url.replace("https://www.infocasas.com.uy/alquiler-temporal/", ""))).toEqual([
      "apartamentos/maldonado?order=3", "casas/maldonado?order=3",
      "apartamentos/maldonado/pagina2?order=3", "casas/maldonado/pagina2?order=3",
    ]);
    expect(result.coverage).toMatchObject({ pagesRead: 4, failedPages: 0, capped: false });
  });
  it("gives up a list after three failures and reports the cap", async () => {
    const failing = await harvestSeasonalInfoCasas({ departments: ["Rocha"], now: () => NOW, fetchPage: async () => null });
    expect(failing).toMatchObject({ ok: false, coverage: { failedPages: 6, pagesRead: 0 } });
    const capped = await harvestSeasonalInfoCasas({
      departments: ["Maldonado"], maxPages: 1, now: () => NOW,
      fetchPage: async () => page([row()], 1, 50, true),
    });
    expect(capped.coverage.capped).toBe(true);
  });
  it("drops rows outside the department the URL asked for", async () => {
    const result = await harvestSeasonalInfoCasas({
      departments: ["Rocha"], now: () => NOW,
      fetchPage: async () => page([row()]),
    });
    expect(result.listings).toHaveLength(0);
  });
});
