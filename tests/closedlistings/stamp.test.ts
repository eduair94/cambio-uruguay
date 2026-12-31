import { describe, expect, it } from "vitest";
import { closedSale } from "../../classes/closedlistings/build";
import { CLOSED_SNAPSHOTS, copyIdOf } from "../../classes/closedlistings/snapshots";
import { closedBlock, copyFate, rentalTold, type Told } from "../../classes/closedlistings/stamp";
import { CLOSED_RUBROS } from "../../classes/closedlistings/types";

const told = (over: Partial<Told> = {}): Told => ({ id: "fb:1", state: "sold", certain: 2, since: "2026-12-24T10:00:00.000Z", firstSeen: "2026-12-10", ...over });

describe("closedBlock", () => {
  it("counts from the day the portal says it was published", () => {
    expect(closedBlock(told(), "2026-12-12T09:00:00.000Z", "2026-12-14")).toEqual({
      state: "sold", certain: 2, since: "2026-12-24T10:00:00.000Z", listedSince: "2026-12-12", listedExact: true, days: 12,
    });
  });
  it("without that date it counts from our first sight of it, and says so", () => {
    expect(closedBlock(told(), null, "2026-12-14")).toMatchObject({ listedSince: "2026-12-14", listedExact: false, days: 10 });
    expect(closedBlock(told(), undefined, undefined)).toMatchObject({ listedSince: "2026-12-10", listedExact: false });
  });
  it("a publication date of nine years ago is another life of the advert", () => {
    expect(closedBlock(told(), "2017-09-26", "2026-12-14")).toMatchObject({ listedExact: false, days: 10 });
  });
  it("a date after the close is no date, and the same day is zero days", () => {
    expect(closedBlock(told({ firstSeen: "" }), "2027-01-10", null)).toMatchObject({ listedSince: null, listedExact: false, days: null });
    expect(closedBlock(told({ since: "2026-12-24" }), "2026-12-24T15:00:00.000Z", null)).toMatchObject({ days: 0 });
  });
});

describe("which copy each closed advert is", () => {
  it("every directory has its collection, and its own spelling of a Marketplace id", () => {
    expect(new Set(CLOSED_RUBROS.map(rubro => CLOSED_SNAPSHOTS[rubro].collection)).size).toBe(CLOSED_RUBROS.length);
    expect(["autos", "motos", "computadoras", "repuestos"].map(rubro => copyIdOf(rubro as never, "fb:1"))).toEqual(["fb-1", "fb-1", "fb-1", "fb-1"]);
    expect(["equipar", "movilidad", "cortadoras"].map(rubro => copyIdOf(rubro as never, "fb:1"))).toEqual(["fb:1", "fb:1", "fb:1"]);
    expect(copyIdOf("autos", "ml-MLU1")).toBe("ml-MLU1");
    expect(copyIdOf("viviendas", "sale:infocasas:185492892")).toBe("infocasas-185492892");
  });
  it("a rental is told by the advert that says the most", () => {
    const rows = new Map([["facebook:1", told()], ["infocasas:2", told({ id: "alquiler:infocasas:2", state: "unlisted", certain: 0 })]]);
    expect(rentalTold(["infocasas:2", "facebook:1", "mercadolibre:3"], rows)?.state).toBe("sold");
    expect(rentalTold(["mercadolibre:3"], rows)).toBeNull();
  });
});

describe("copyFate", () => {
  it("an advert that is no longer told loses its copy, stamped or not, and the mark of one not built", () => {
    for (const row of [{}, { closed: {} }, { unbuilt: true }]) expect(copyFate("autos", row, null, false)).toBe("drop");
  });
  it("a rental still waiting for its portal keeps the copy, and one offered elsewhere is not shown", () => {
    expect(copyFate("alquileres", {}, null, false)).toBe("leave");
    expect(copyFate("alquileres", { closed: {} }, null, false)).toBe("drop");
    expect(copyFate("alquileres", { closed: {} }, told(), true)).toBe("unstamp");
  });
  it("a copy made while the list was being written waits for the next run", () => {
    expect(copyFate("autos", { closed: {} }, null, false, true)).toBe("leave");
    expect(copyFate("alquileres", { closed: {} }, null, false, true)).toBe("leave");
    expect(copyFate("autos", {}, told(), false, true)).toBe("stamp");
  });
  it("only what could be built is stamped", () => {
    expect(copyFate("motos", {}, told(), false)).toBe("stamp");
    expect(copyFate("motos", { unbuilt: true }, told(), false)).toBe("leave");
  });
});

describe("closedSale", () => {
  const listing = {
    id: "sale:infocasas:1", listingId: "infocasas:1", source: "infocasas", operation: "sale", url: "https://www.infocasas.com.uy/casa/1", title: "Casa en Salinas", description: "Casa de tres dormitorios",
    price: { amount: 5_100_000, currency: "UYU" }, propertyType: "casa", department: "Canelones", locality: "Salinas", neighborhood: "", bedrooms: 3, bathrooms: 1, area: null, areas: null, image: null, images: [],
    sellerName: "Ana Pérez", sellerType: "particular", riskFlags: [], amenities: [], lastSeen: "2026-12-01T06:00:00.000Z",
  };
  const row = { id: listing.id, firstSeen: "2026-10-01T06:00:00.000Z", lastSeen: listing.lastSeen, listing };
  it("keeps a home priced in pesos when there is a rate, and never the name of a private person", () => {
    expect(closedSale(row)).toBeNull();
    const kept = closedSale(row, 42.5);
    expect(kept).toMatchObject({ key: "infocasas-1", price: { amount: 5_100_000, currency: "UYU" }, sellerName: "" });
    expect(JSON.stringify(kept)).not.toContain("Ana Pérez");
    // The currency is read as the directory read it while the advert was live.
    expect(closedSale(row, 42.5, sale => ({ ...sale, price: { ...sale.price, currency: "USD" }, currencyInferred: true }))).toMatchObject({ price: { amount: 5_100_000, currency: "USD" }, currencyInferred: true, sellerName: "" });
    expect(closedSale(row, 42.5, () => null)).toBeNull();
  });
});
