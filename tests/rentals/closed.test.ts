import { describe, expect, it } from "vitest";
import { closedRentalRow, departedRental } from "../../classes/rentals/closed";
import type { RentalOffer, RentalProperty } from "../../classes/rentals/types";

const offer = (over: Partial<RentalOffer>): RentalOffer => ({
  source: "facebook", listingId: "facebook:1", url: "https://www.facebook.com/marketplace/item/1/", title: "Apartamento en Cordón", price: 25_000, currency: "UYU", priceUyu: 25_000,
  commonExpenses: null, commonExpensesCurrency: null, sellerName: "Ana Pérez", sellerType: "desconocido", image: "https://scontent.fbcdn.net/a.jpg", publishedAt: "2026-12-01", petsAllowed: null,
  guarantees: ["anda"], parkingSpaces: null, furnished: null, firstSeen: "2026-12-02", lastSeen: "2026-12-20",
  details: { description: "Luminoso, a estrenar", images: ["https://scontent.fbcdn.net/b.jpg"], builtArea: 45, totalArea: null, landArea: null, terraceArea: null, amenities: ["Balcón"], guaranteeText: "" },
  identity: { version: 1, propertyType: "apartamento", department: "Montevideo", neighborhood: "Cordón", address: "", street: "", streetNumber: "", latitude: null, longitude: null, bedrooms: 1, bathrooms: 1, area: 45 },
  publicContact: { version: 1, name: "Ana Pérez", channels: [{ kind: "phone", value: "099123456", sourceUrl: "https://x.uy/1", observedAt: "2026-12-20" }] },
  ...over,
});
const property = (offers: RentalOffer[]) => ({
  key: "montevideo-cordon-apartamento-1", title: "Apartamento en Cordón", propertyType: "apartamento", department: "Montevideo", neighborhood: "Cordón", address: "", addressKey: "secret-key",
  latitude: -34.9, longitude: -56.18, bedrooms: 1, bathrooms: 1, area: 45, parkingSpaces: null, furnished: null, petsAllowed: null, guarantees: ["anda"], priceUyu: 25_000, price: 25_000, currency: "UYU",
  offers, sources: ["facebook"], freshAt: "2026-12-01", firstSeen: "2026-12-02", lastSeen: "2026-12-20", officialZone: { zone: "cordon" },
}) as unknown as RentalProperty;

describe("the copy of a rental that is no longer on offer", () => {
  const portal = offer({ source: "infocasas", listingId: "infocasas:9", sellerName: "Inmobiliaria Sur", sellerType: "inmobiliaria", price: 27_000, priceUyu: 27_000 });
  const row = closedRentalRow(property([offer({}), portal]), item => item.source === "facebook") as any;

  it("keeps the advert whole: photos, description, price, guarantees and place", () => {
    expect(row).toMatchObject({ key: "montevideo-cordon-apartamento-1", price: 25_000, bedrooms: 1, neighborhood: "Cordón", latitude: -34.9, guarantees: ["anda"], officialZone: { zone: "cordon" }, advertIds: ["facebook:1"] });
    expect(row.offers).toHaveLength(1);
    expect(row.offers[0].details).toMatchObject({ description: "Luminoso, a estrenar", images: ["https://scontent.fbcdn.net/b.jpg"], amenities: ["Balcón"] });
    expect(row.sources).toEqual(["facebook"]);
  });

  it("leaves out a private person's name and phone and what only the dedupe uses", () => {
    expect(JSON.stringify(row)).not.toMatch(/Ana Pérez|099123456|secret-key|"identity"/);
    const agency = closedRentalRow(property([portal]), () => true) as any;
    expect(agency.offers[0].sellerName).toBe("Inmobiliaria Sur");
  });

  it("cleans a phone out of texts stored before titles were cleaned", () => {
    const old = offer({ title: "Alquilo apto Cordón 099 123 456", details: { ...offer({}).details!, description: "Luminoso. Llamar al 099 123 456" } });
    expect(JSON.stringify(closedRentalRow(property([old]), () => true))).not.toMatch(/099 ?123 ?456/);
  });

  it("adds the advert that closes to the ones of the same home that closed before", () => {
    const both = closedRentalRow(property([portal]), item => item.source === "infocasas", [offer({}), offer({ source: "infocasas", listingId: "infocasas:9", price: 1 })]) as any;
    expect(both.advertIds.sort()).toEqual(["facebook:1", "infocasas:9"]);
    expect(both.offers.find((item: any) => item.source === "infocasas").price).toBe(27_000);
  });

  it("is nothing for a property that keeps all its adverts", () => {
    expect(closedRentalRow(property([portal]), item => item.source === "facebook")).toBeNull();
  });
});

describe("the copy of a Facebook rental the directory had already deleted", () => {
  // As classes/rentals/departures.ts keeps one.
  const departure = {
    advertId: "facebook:7", source: "facebook", propertyKey: "montevideo-casa-7", outcome: "assumed_rented", title: "Casa en Villa Española", propertyType: "casa", department: "Montevideo",
    neighborhood: "Villa Española", officialZone: { zone: "mvd:24" }, latitude: null, longitude: null, bedrooms: 1, bathrooms: 1, area: null, parkingSpaces: null, furnished: null, petsAllowed: null,
    guarantees: ["anda"], terms: [], sellerType: "desconocido", agency: null, price: 18_000, currency: "UYU", currencyInferred: false, stayPriceSuspect: false, priceUyu: 18_000, commonExpenses: null,
    commonExpensesCurrency: null, prices: [{ d: "2026-09-13", p: 18_000, c: "UYU" }], publishedAt: null, firstSeen: "2026-08-22", lastSeen: "2026-12-07", daysListed: 107, recordedAt: "2026-12-23", returns: 0,
  };
  const row = closedRentalRow(departedRental(departure, "Con fondo. Llamar al 099 123 456", "https://fotos.cambio-uruguay.com/fb/7/a.jpg"), () => true) as any;

  it("is the row the directory drew, with its description and its copied photo", () => {
    expect(row).toMatchObject({
      key: "montevideo-casa-7", title: "Casa en Villa Española", propertyType: "casa", department: "Montevideo", neighborhood: "Villa Española", bedrooms: 1, bathrooms: 1, price: 18_000, priceUyu: 18_000, currency: "UYU",
      guarantees: ["anda"], sources: ["facebook"], firstSeen: "2026-08-22", lastSeen: "2026-12-07", advertIds: ["facebook:7"], officialZone: { zone: "mvd:24" },
    });
    expect(row.offers).toHaveLength(1);
    expect(row.offers[0]).toMatchObject({ listingId: "facebook:7", url: "https://www.facebook.com/marketplace/item/7/", image: "https://fotos.cambio-uruguay.com/fb/7/a.jpg", price: 18_000 });
    expect(row.offers[0].details.description).toContain("Con fondo");
  });

  it("carries no phone and none of the private record", () => {
    expect(JSON.stringify(row)).not.toMatch(/099 ?123 ?456|outcome|daysListed|recordedAt|"prices"|currencyInferred/);
  });
});
