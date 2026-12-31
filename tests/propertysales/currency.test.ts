import { describe, expect, it } from "vitest";
import { isPriceEvidence, resolveSaleCurrencies, saleCurrencyReader, saleCurrencyVerdict, saleMarket } from "../../classes/propertysales/currency";
import { buildSaleCatalog, publicSaleListing, saleOpportunityInputs } from "../../classes/propertysales/project";
import type { OpportunityListing } from "../../classes/propertyopportunities/types";

const NOW = "2026-12-31T12:00:00.000Z", RATE = 42.6;
const advert = (n: number, amount: number, currency: "USD" | "UYU", over: Partial<OpportunityListing> = {}): OpportunityListing => ({
  id: `sale:infocasas:${n}`, operation: "sale", source: "infocasas", listingId: `infocasas:${n}`, url: `https://www.infocasas.com.uy/venta/${n}`,
  title: "Apartamento frente al mar", description: "Luminoso.", image: null, sellerName: "Agencia Uno",
  department: "Maldonado", locality: "Punta del Este", neighborhood: "Península", propertyType: "apartamento", bedrooms: 2, bathrooms: 2, parkingSpaces: null, furnished: null,
  price: { amount, currency }, expenses: null, area: { value: 100, basis: "built" }, lastSeen: NOW, publishedAt: "2026-12-01", ...over,
});
/** Thirty flats from US$ 200.000 to US$ 490.000: US$ 2.000 to 4.900 a square metre. */
const market = Array.from({ length: 30 }, (_, i) => advert(1_000 + i, 200_000 + i * 10_000, "USD"));
const catalog = (...rows: OpportunityListing[]) => buildSaleCatalog([...market, ...rows].map(listing => ({ listing })), NOW, RATE).listings;
const published = (row: OpportunityListing) => catalog(row).find(({ id }) => id === row.id);

describe("a sale published in pesos that is in dollars", () => {
  it("is read in dollars and says so", () => {
    // The advert the owner saw: a flat of Punta del Este at "$ 1.150.000", which would be US$ 27.000.
    expect(published(advert(1, 1_150_000, "UYU", { area: { value: 212, basis: "built" } }))).toMatchObject({ price: { amount: 1_150_000, currency: "USD" }, currencyInferred: true });
  });

  it("needs a second measure, or a publisher that made the same mistake elsewhere", () => {
    const bare = advert(2, 900_000, "UYU", { area: null }), caught = advert(12, 1_150_000, "UYU", { sellerName: "Agencia Uno" });
    expect(published(bare)!.price.currency).toBe("UYU");
    expect(catalog(bare, caught).find(({ id }) => id === bare.id)).toMatchObject({ price: { currency: "USD" }, currencyInferred: true });
    expect(catalog({ ...bare, sellerName: "Otra" }, caught).find(({ id }) => id === bare.id)!.price.currency).toBe("UYU");
  });

  it("believes the advert that asks pesos with its own words", () => {
    const read = (description: string) => published(advert(13, 1_150_000, "UYU", { description }))!.price.currency;
    for (const words of ["Se vende en pesos uruguayos: 1.150.000.", "Precio: $ 1.150.000 pesos", "Valor 1.150.000 en moneda nacional", "Precio 1.150.000 UYU", "En venta $U 1.150.000"]) expect(read(words), words).toBe("UYU");
    for (const words of ["Gastos comunes de 6.000 pesos.", "Precio de venta: U$S 1.150.000.", "Hermosa venta. Gastos de 6.000 pesos."]) expect(read(words), words).toBe("USD");
  });

  it("reads one advert against the published catalogue, whose own deduced prices teach nothing", () => {
    const rows = catalog(advert(15, 1_150_000, "UYU")), read = saleCurrencyReader(rows, RATE);
    const closed = publicSaleListing({ listing: advert(16, 900_000, "UYU", { area: null }) }, NOW, RATE)!;
    expect(rows.filter(row => !isPriceEvidence(row))).toHaveLength(1);
    expect(read(closed)).toMatchObject({ price: { amount: 900_000, currency: "USD" }, currencyInferred: true });
    expect(read(publicSaleListing({ listing: advert(17, 3_900_000, "UYU") }, NOW, RATE)!)).toBeNull();
    expect(saleMarket(rows)(closed)).toEqual(saleMarket(catalog())(closed));
  });

  it("stays in pesos when the pesos buy such a home", () => {
    const real = published(advert(3, 9_000_000, "UYU"))!;
    expect(real.price).toEqual({ amount: 9_000_000, currency: "UYU" });
    expect(real).not.toHaveProperty("currencyInferred");
    // Cheap for its size, ordinary as a whole: one measure in doubt is not enough to change a price.
    expect(published(advert(4, 6_000_000, "UYU", { area: { value: 900, basis: "built" } }))?.price.currency).toBe("UYU");
  });

  it("is not published when neither currency makes sense", () => {
    expect(published(advert(5, 3_900_000, "UYU"))).toBeUndefined();
  });

  it("is left alone where too few homes say what one costs", () => {
    const alone = advert(7, 1_150_000, "UYU", { department: "Flores", neighborhood: "Trinidad" });
    expect(published(alone)?.price.currency).toBe("UYU");
    expect(saleCurrencyVerdict(publicSaleListing({ listing: alone }, NOW, RATE)!, saleMarket([]), RATE)).toBe("as_published");
  });

  it("never touches a price in dollars", () => {
    expect(resolveSaleCurrencies(catalog(), RATE)).toMatchObject({ inferred: 0, withheld: 0 });
    expect(catalog().every(isPriceEvidence)).toBe(true);
  });

  it("is neither a bargain nor what others are compared with", () => {
    const wrong = advert(8, 1_150_000, "UYU"), fair = advert(9, 9_000_000, "UYU");
    const ids = saleOpportunityInputs([...market, wrong, fair].map(listing => ({ listing })), NOW, RATE).map(row => row.id);
    expect(ids).toContain(fair.id);
    expect(ids).not.toContain(wrong.id);
    expect(ids).toHaveLength(market.length + 1);
  });
});

it("a portal's own test advert is no home for sale", () => {
  expect(publicSaleListing({ listing: advert(10, 200_000, "USD", { sellerName: "Test" }) }, NOW, RATE)).toBeNull();
  expect(publicSaleListing({ listing: advert(11, 200_000, "USD", { sellerName: "Testa Propiedades" }) }, NOW, RATE)).not.toBeNull();
});
