import { describe, expect, it } from "vitest";
import {
  changedVerdicts,
  departureDocument,
  facebookDepartures,
  harvestedAdverts,
  judgeDepartures,
  type DepartureAdvert,
  type RentalDepartureOutcome,
} from "../../classes/rentals/departures";
import type { RentalProperty } from "../../classes/rentals/types";

const TODAY = "2026-12-22";
const HEALTHY = new Set(["infocasas", "mercadolibre"]);
const advert = (id: string, over: Partial<DepartureAdvert> = {}): DepartureAdvert => ({
  advertId: `infocasas:${id}`, propertyKey: `p${id}`, source: "infocasas", title: "Apartamento luminoso en Pocitos", sellerName: "Inmobiliaria Sur",
  bedrooms: 2, neighborhood: "Pocitos", priceUyu: 30_000, firstSeen: "2026-11-20", lastSeen: "2026-12-10", ...over,
});
const judge = (stored: DepartureAdvert[], harvested: DepartureAdvert[] = [], healthySources: ReadonlySet<string> = HEALTHY) =>
  Object.fromEntries(judgeDepartures({ stored, harvested, healthySources, today: TODAY }).map((v) => [v.advert.advertId, v.outcome]));

describe("which adverts are gone, and what that says", () => {
  it("assumes rented an advert unseen for 10 days on a portal that is being read", () => {
    expect(judge([advert("1", { lastSeen: "2026-12-12" }), advert("2", { title: "Otro", lastSeen: "2026-12-13" })])).toEqual({ "infocasas:1": "assumed_rented" });
  });

  it("proves nothing while the portal is down or came back short", () => {
    expect(judge([advert("1")], [], new Set())).toEqual({ "infocasas:1": "unverified" });
  });

  it("does not count an advert this very run read, however old its stored reading is", () => {
    expect(judge([advert("1")], [advert("1", { lastSeen: TODAY })])).toEqual({});
  });

  it("does not count an advert whose latest reading sits in another property", () => {
    expect(judge([advert("1"), advert("1", { propertyKey: "other", lastSeen: "2026-12-21" })])).toEqual({});
  });

  it("calls it republished when the same publisher put the same home up again", () => {
    const twin = advert("2", { firstSeen: "2026-12-11", lastSeen: "2026-12-21" });
    expect(judge([advert("1"), twin])).toEqual({ "infocasas:1": "republished" });
    expect(judge([advert("1")], [advert("2", { firstSeen: TODAY, lastSeen: TODAY })])).toEqual({ "infocasas:1": "republished" });
  });

  it("counts a chain of republications once: only the last link is assumed rented", () => {
    expect(judge([
      advert("1", { firstSeen: "2026-11-01", lastSeen: "2026-12-05" }),
      advert("2", { firstSeen: "2026-12-05", lastSeen: "2026-12-11" }),
    ])).toEqual({ "infocasas:1": "republished", "infocasas:2": "assumed_rented" });
  });

  it("knows a Mercado Libre home put up again although only one of the two adverts names its store", () => {
    const ml = (id: string, over: Partial<DepartureAdvert>) => advert(id, { advertId: `mercadolibre:${id}`, source: "mercadolibre", sellerName: "Mercado Libre", ...over });
    const later = { firstSeen: "2026-12-11", lastSeen: "2026-12-21" };
    const verdict = (first: string, second: string, priceUyu = 30_000) =>
      judge([ml("1", { sellerName: first }), ml("2", { ...later, sellerName: second, priceUyu })])["mercadolibre:1"];
    expect(verdict("Mercado Libre", "Remax Focus")).toBe("republished");
    expect(verdict("Remax Focus", "Mercado Libre")).toBe("republished");
    expect(verdict("Remax Focus", "Remax Focus")).toBe("republished");
    expect(verdict("Mercado Libre", "Mercado Libre")).toBe("republished");
    expect(verdict("Remax Focus", "Acsa")).toBe("assumed_rented");
    // A dollar rent is converted at each day's rate.
    expect(verdict("Mercado Libre", "Remax Focus", 30_400)).toBe("republished");
    // The same generic title at another price, with only one publisher known, is another home.
    expect(verdict("Remax Focus", "Mercado Libre", 62_000)).toBe("assumed_rented");
    expect(verdict("Mercado Libre", "Remax Focus", 62_000)).toBe("assumed_rented");
    // The publisher known to be the same may change the price, as before.
    expect(verdict("Remax Focus", "Remax Focus", 28_000)).toBe("republished");
    expect(verdict("Mercado Libre", "Mercado Libre", 28_000)).toBe("republished");
  });

  it("needs the same publisher, home and time for a twin", () => {
    const later = { firstSeen: "2026-12-11", lastSeen: "2026-12-21" };
    for (const other of [{ sellerName: "Otra" }, { bedrooms: 3 }, { neighborhood: "Cordón" }, { title: "Casa" }, { firstSeen: "2026-11-25" }]) {
      expect(judge([advert("1"), advert("2", { ...later, ...other })])).toEqual({ "infocasas:1": "assumed_rented" });
    }
    // Nobody's name: a generic title is only a twin at the same price.
    const anonymous = { sellerName: "" };
    expect(judge([advert("1", anonymous), advert("2", { ...later, ...anonymous, priceUyu: 31_000 })])).toEqual({ "infocasas:1": "assumed_rented" });
    expect(judge([advert("1", anonymous), advert("2", { ...later, ...anonymous })])).toEqual({ "infocasas:1": "republished" });
  });

  it("reads the word the publisher wrote, but not a reserved parking space", () => {
    expect(judge([advert("1", { title: "(Reservada) Preciosa PH" }), advert("2", { title: "Apto con cochera reservada" })], [], new Set())).toEqual({
      "infocasas:1": "marked_rented", "infocasas:2": "unverified",
    });
  });
});

describe("what gets written", () => {
  const known = (outcome: RentalDepartureOutcome, lastSeen = "2026-12-10") => new Map([["infocasas:1", { advertId: "infocasas:1", lastSeen, outcome }]]);
  const verdict = (outcome: "assumed_rented" | "republished" | "unverified") => [{ advert: advert("1"), outcome }];

  it("writes a new departure, a corrected reading and a second departure, and nothing else", () => {
    expect(changedVerdicts(verdict("assumed_rented"), new Map())).toHaveLength(1);
    expect(changedVerdicts(verdict("assumed_rented"), known("assumed_rented"))).toHaveLength(0);
    expect(changedVerdicts(verdict("assumed_rented"), known("unverified"))).toHaveLength(1);
    expect(changedVerdicts(verdict("republished"), known("assumed_rented"))).toHaveLength(1);
    expect(changedVerdicts(verdict("assumed_rented"), known("returned", "2026-11-30"))).toHaveLength(1);
  });

  it("does not take back a reading on weaker evidence", () => {
    expect(changedVerdicts(verdict("unverified"), known("assumed_rented"))).toHaveLength(0);
    expect(changedVerdicts(verdict("assumed_rented"), known("republished"))).toHaveLength(0);
  });

  const property = (offer: Record<string, unknown>) => ({
    key: "p1", propertyType: "apartamento", department: "Montevideo", neighborhood: "Pocitos", latitude: -34.9, longitude: -56.1, bedrooms: 2, bathrooms: 1, area: 60,
    offers: [{ source: "infocasas", listingId: "infocasas:1", title: "Apto en Pocitos 099 123 456", price: 30_000, currency: "UYU", priceUyu: 30_000,
      commonExpenses: 5_000, commonExpensesCurrency: "UYU", sellerName: "Ana Pérez", sellerType: "particular", publishedAt: null,
      firstSeen: "2026-11-20", lastSeen: "2026-12-10", ...offer }],
  }) as unknown as RentalProperty;

  it("keeps the facts for statistics, never a private person's name or phone", () => {
    const document = departureDocument(verdict("assumed_rented")[0]!, property({}), [{ d: "2026-11-20", p: 32_000, c: "UYU" }])!;
    expect(document).toMatchObject({ outcome: "assumed_rented", neighborhood: "Pocitos", bedrooms: 2, area: 60, price: 30_000, commonExpenses: 5_000, daysListed: 20, agency: null });
    expect(document.prices).toHaveLength(1);
    expect(JSON.stringify(document)).not.toMatch(/Ana|099/);
    expect(departureDocument(verdict("assumed_rented")[0]!, property({ sellerType: "inmobiliaria", sellerName: "Inmobiliaria Sur" }), [])!.agency).toBe("Inmobiliaria Sur");
  });

  it("records what Facebook itself said of an advert it stopped offering", () => {
    const facebook = (id: string) => ({ ...property({ source: "facebook", listingId: `facebook:${id}` }), key: id }) as RentalProperty;
    const unavailable = new Map([
      ["1000001", { state: "sold" as const }], ["1000002", { state: "removed" as const }], ["1000003", { state: "paused" as const }],
    ]);
    const verdicts = facebookDepartures([facebook("1000001"), facebook("1000002"), facebook("1000003"), facebook("1000004"), property({})], unavailable);
    expect(verdicts.map(({ advert, outcome }) => [advert.propertyKey, outcome])).toEqual([
      ["1000001", "marked_rented"], ["1000002", "unverified"], ["1000003", "unverified"],
    ]);
    expect(departureDocument(verdicts[0]!, facebook("1000001"), [])).toMatchObject({ source: "facebook", outcome: "marked_rented", price: 30_000 });
  });

  it("counts the days from the portal's own publication date when it is older", () => {
    expect(departureDocument(verdict("assumed_rented")[0]!, property({ publishedAt: "2026-11-10" }), [])!.daysListed).toBe(30);
  });

  it("reads a harvested advert under the same id as a stored one", () => {
    const row = { source: "infocasas" as const, listingId: "infocasas:1", title: "Apto", sellerName: "", bedrooms: 1, neighborhood: "", price: 1_000, currency: "USD" };
    expect(harvestedAdverts([row], TODAY, 40)).toMatchObject([{ advertId: "infocasas:1", priceUyu: 40_000, firstSeen: TODAY }]);
  });
});
