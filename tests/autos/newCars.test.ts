import { describe, expect, it } from "vitest";
import { attachBodyType } from "../../classes/autos/bodyType";
import { buildNewCarCatalog, foldNewCarCopies, newCarPrices, newCarVersions, pricedNewCars, publicNewCar, usedCarPrices, withNewCarDetail } from "../../classes/autos/newCars";
import type { PublicCarOwnership, PublicCarPartsGrade } from "../../classes/autos/publicTypes";
import type { CarDetail, CarListing } from "../../classes/autos/types";

const NOW = new Date("2026-12-23T12:00:00.000Z");
let serial = 0;
function car(overrides: Partial<CarListing> = {}): CarListing {
  serial += 1;
  const priceUsd = overrides.priceUsd ?? 20_000;
  return {
    id: `MLU${serial}`, source: "mercadolibre", brandId: "1", brand: "Chevrolet", modelId: "2", model: "Onix",
    title: "Chevrolet Onix 1.0 Turbo Premier", year: 2026, km: 0, price: priceUsd, currency: "USD",
    transmission: "manual", fuel: "nafta", neighborhood: null, department: "Montevideo", sellerType: "dealer",
    sellerId: `s${serial}`, picture: "https://http2.mlstatic.com/D_1.webp", pictureCount: 9,
    permalink: `https://auto.mercadolibre.com.uy/MLU-${serial}-chevrolet-_JM`, observedAt: NOW.toISOString(), key: `ml-MLU${serial}`,
    brandSlug: "chevrolet", modelSlug: "onix", marketSlug: "chevrolet-onix", engine: "1.0", trim: null, trimLabel: null,
    kmQuality: "placeholder", flags: [], priceConverted: false, firstSeen: "2026-12-20T00:00:00.000Z", lastSeen: NOW.toISOString(),
    priceDrop: null, sourceName: "Mercado Libre", reference: null, detail: null, official: false, priceFrom: false,
    ...overrides, priceUsd,
  } as CarListing;
}
const detail = (overrides: Partial<CarDetail> = {}): CarDetail => ({
  readAt: NOW.toISOString(), price: 19_000, currency: "USD", active: true, brand: "Chevrolet", model: "Onix", year: 2026, km: 0,
  version: "1.0 Turbo Premier", engineText: "1.0", sellerName: null, bodyType: "Hatchback", color: "Blanco", doors: 5,
  pictures: ["https://http2.mlstatic.com/D_1.webp", "https://http2.mlstatic.com/D_2.webp"], specs: { Potencia: "116 hp" },
  flags: ["financing"], description: "Financiamos hasta 60 cuotas", ...overrides,
});
const used = (overrides: Partial<CarListing> = {}) => ({
  marketSlug: "chevrolet-onix", year: 2026, trim: null, fuel: "nafta" as const, priceUsd: 14_000, currencyInferred: false, flags: [], ...overrides,
});

describe("foldNewCarCopies", () => {
  it("deja un aviso por oferta de la misma concesionaria, el último visto, con la primera fecha", () => {
    const folded = foldNewCarCopies([
      car({ sellerId: "a", key: "ml-1", firstSeen: "2026-12-01T00:00:00.000Z", lastSeen: "2026-12-21T00:00:00.000Z" }),
      car({ sellerId: "a", key: "ml-2", firstSeen: "2026-12-10T00:00:00.000Z" }),
      car({ sellerId: "a", key: "ml-3", priceUsd: 21_000 }),
      car({ sellerId: "b", key: "ml-4" }),
    ]);
    expect(folded.map(listing => listing.key).sort()).toEqual(["ml-2", "ml-3", "ml-4"]);
    expect(folded.find(listing => listing.key === "ml-2")!.firstSeen).toBe("2026-12-01T00:00:00.000Z");
  });
  it("entre copias del mismo día queda la que tiene la ficha leída, pero no una de hace una semana", () => {
    const copies = (lastSeen: string) => foldNewCarCopies([
      car({ sellerId: "a", key: "ml-1", detail: detail(), lastSeen }), car({ sellerId: "a", key: "ml-2" }),
    ]).map(listing => listing.key);
    expect(copies("2026-12-23T03:00:00.000Z")).toEqual(["ml-1"]);
    expect(copies("2026-12-16T03:00:00.000Z")).toEqual(["ml-2"]);
  });
  it("una copia sin versión es la misma oferta que la única versión nombrada; entre dos versiones no se adivina", () => {
    const keysOf = (...trims: (string | null)[]) => foldNewCarCopies(trims.map((trim, index) => car({ sellerId: "a", key: `ml-${index}`, trim }))).length;
    expect(keysOf("premier", null, null)).toBe(1);
    expect(keysOf("premier", "ltz", null)).toBe(3);
    expect(keysOf(null, null)).toBe(1);
    const [offer, ...rest] = foldNewCarCopies([
      car({ sellerId: "a", key: "ml-1", trim: "premier", trimLabel: "Premier", lastSeen: "2026-12-20T00:00:00.000Z" }), car({ sellerId: "a", key: "ml-2" }),
    ]);
    expect(rest).toEqual([]);
    expect(offer).toMatchObject({ key: "ml-2", trim: "premier", trimLabel: "Premier" });
  });
});

describe("la versión de un 0 km", () => {
  const rows = [["Shark", "Premium"], ["Shark", "Advanced"], ["Onix", "Midnight"], ["Onix", "Redline"]].flatMap(([model, version]) =>
    Array.from({ length: 3 }, () => ({ brandId: "1", modelId: model!, brand: "Byd", model: model!, title: `Byd ${model} ${version}` })));
  it("sale de los propios 0 km sólo en los modelos que los usados no nombran", () => {
    const versions = newCarVersions(rows, [{ brandId: "1", modelId: "Onix", trims: ["LTZ"] }, { brandId: "1", modelId: "Shark", trims: [] }]);
    expect(versions.map(item => item.modelId)).toEqual(["Shark"]);
    expect([...versions[0]!.trims].sort()).toEqual(["advanced", "premium"]);
  });
  it("la dice la ficha cuando el título calla, y el título manda si la dice", () => {
    expect(withNewCarDetail(car(), detail(), ["Premier", "LTZ"])).toMatchObject({ trim: "premier", trimLabel: "Premier" });
    expect(withNewCarDetail(car({ trim: "ltz", trimLabel: "LTZ" }), detail(), ["Premier", "LTZ"])).toMatchObject({ trim: "ltz", trimLabel: "LTZ" });
  });
});

describe("pricedNewCars", () => {
  it("saca la entrega publicada como precio y conserva la versión más barata de una pickup", () => {
    const kept = pricedNewCars([
      car({ key: "entrega", priceUsd: 7_888 }), car({ key: "nafta", priceUsd: 39_000 }), car({ priceUsd: 62_000 }), car({ priceUsd: 70_000 }), car({ priceUsd: 71_000 }),
    ]);
    expect(kept.map(listing => listing.key)).not.toContain("entrega");
    expect(kept.map(listing => listing.key)).toContain("nafta");
  });
  it("sin vendedores para una mediana, sólo cuenta el piso absoluto y lo que el aviso declara", () => {
    expect(pricedNewCars([car({ priceUsd: 1_898 }), car({ key: "ok", priceUsd: 9_990 }), car({ priceUsd: 15_000, flags: ["financing"] })]).map(listing => listing.key)).toEqual(["ok"]);
  });
  it("quien publica muchas entregas no baja la mediana", () => {
    const deposits = Array.from({ length: 10 }, () => car({ sellerId: "entregas", priceUsd: 7_500 }));
    const kept = pricedNewCars([...deposits, car({ priceUsd: 20_000 }), car({ priceUsd: 21_000 })]);
    expect(kept.map(listing => listing.priceUsd)).toEqual([20_000, 21_000]);
  });
});

describe("newCarPrices", () => {
  it("compara contra el 0 km más barato del modelo que otro vendedor respalda", () => {
    const prices = newCarPrices([car({ priceUsd: 15_000 }), car({ priceUsd: 20_000 }), car({ priceUsd: 21_000 })]);
    expect(prices.of(used())).toEqual({ priceUsd: 20_000, basis: "model", year: 2026, adverts: 3, sellers: 3, gapUsd: 6_000, gap: 0.3 });
  });
  it("sólo compara autos del mismo año: un 2015 contra uno 2026 no dice nada", () => {
    const prices = newCarPrices([
      car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 }), car({ year: 2025, priceUsd: 18_000 }), car({ year: 2025, priceUsd: 18_500 }),
    ]);
    expect(prices.of(used({ year: 2015 }))).toBeNull();
    expect(prices.of(used({ year: 2025 }))).toMatchObject({ priceUsd: 18_000, year: 2025 });
    expect(prices.of(used())).toMatchObject({ priceUsd: 20_000, year: 2026 });
  });
  it("una web que no dice el año da el «desde» del modelo, no una comparación por año", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000, official: true, yearInferred: true })]);
    expect(prices.of(used())).toBeNull();
    expect(prices.modelFrom("chevrolet-onix")).toMatchObject({ priceUsd: 20_000, yearInferred: true });
  });
  it("a la tienda oficial no le hace falta respaldo", () => {
    const prices = newCarPrices([car({ priceUsd: 15_000, official: true }), car({ priceUsd: 20_000 })]);
    expect(prices.of(used())?.priceUsd).toBe(15_000);
  });
  it("un solo vendedor no fija un «desde»", () => {
    expect(newCarPrices([car({ sellerId: "a" }), car({ sellerId: "a", priceUsd: 20_500 })]).of(used())).toBeNull();
  });
  it("prefiere la misma versión cuando la venden dos o más", () => {
    const prices = newCarPrices([
      car({ priceUsd: 18_000, trim: "ls" }), car({ priceUsd: 18_500, trim: "ls" }),
      car({ priceUsd: 24_000, trim: "premier" }), car({ priceUsd: 26_000, trim: "premier" }),
      car({ priceUsd: 30_000, trim: "rs" }),
    ]);
    expect(prices.of(used({ trim: "premier" }))).toMatchObject({ basis: "version", priceUsd: 25_000, sellers: 2, gapUsd: 11_000 });
    expect(prices.of(used({ trim: "rs" }))).toMatchObject({ basis: "model", priceUsd: 18_000 });
  });
  it("no compara un eléctrico con uno a nafta del mismo nombre", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 })]);
    expect(prices.of(used({ fuel: "electrico" }))).toBeNull();
    expect(prices.modelFrom("chevrolet-onix")?.priceUsd).toBe(20_000);
  });
  it("calla cuando la moneda o el precio del usado no son seguros", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 })]);
    expect(prices.of(used({ currencyInferred: true }))).toBeNull();
    expect(prices.of(used({ flags: ["financing"] }))).toBeNull();
    expect(prices.of(used({ flags: ["price_mismatch"] }))).toBeNull();
    expect(prices.of(used({ marketSlug: "fiat-uno" }))).toBeNull();
  });
  it("dice que un usado pide más, salvo que la diferencia sea absurda", () => {
    const prices = newCarPrices([car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 })]);
    expect(prices.of(used({ priceUsd: 23_000 }))).toMatchObject({ gapUsd: -3_000, gap: -0.15 });
    expect(prices.of(used({ priceUsd: 31_000 }))).toBeNull();
  });
});

describe("usedCarPrices", () => {
  const usedCars = (prices: number[], overrides: Partial<CarListing> = {}) => prices.map(priceUsd => car({ km: 9_000, kmQuality: "ok", priceUsd, ...overrides }));
  it("dice cuánto sale usado el mismo modelo y año: la mediana de tres vendedores o más", () => {
    const prices = usedCarPrices([...usedCars([16_000, 17_000, 18_000]), ...usedCars([9_000, 9_100, 9_200], { year: 2019 })], NOW);
    expect(prices.of(car())).toEqual({ priceUsd: 17_000, basis: "model", year: 2026, adverts: 3, gapUsd: 3_000, gap: 0.15 });
    expect(prices.of(car({ year: 2027 }))).toBeNull();
    expect(prices.of(car({ yearInferred: true }))).toBeNull();
    expect(prices.of(car({ fuel: "electrico" }))).toBeNull();
  });
  it("prefiere la misma versión, y con menos de tres vendedores no dice nada", () => {
    const prices = usedCarPrices([...usedCars([16_000, 16_500, 17_000], { trim: "ls" }), ...usedCars([19_000, 19_500, 20_000], { trim: "rs" })], NOW);
    expect(prices.of(car({ trim: "rs" }))).toMatchObject({ basis: "version", priceUsd: 19_500 });
    expect(prices.of(car({ trim: "premier" }))).toMatchObject({ basis: "model", priceUsd: 18_000 });
    expect(usedCarPrices(usedCars([16_000, 16_500, 17_000], { sellerId: "uno" }), NOW).of(car())).toBeNull();
  });
  it("no cuenta los avisos que el directorio ya no muestra", () => {
    expect(usedCarPrices([...usedCars([16_000, 17_000]), ...usedCars([18_000], { lastSeen: "2026-12-10T00:00:00.000Z" })], NOW).of(car())).toBeNull();
  });
  it("no cuenta los que declaran choque o deuda, ni los de moneda deducida", () => {
    const prices = usedCarPrices([
      ...usedCars([16_000, 17_000]), ...usedCars([6_000], { title: "Chevrolet Onix chocado" }), ...usedCars([7_000], { currencyInferred: true }),
    ], NOW);
    expect(prices.of(car())).toBeNull();
  });
});

describe("buildNewCarCatalog", () => {
  it("publica la fila marcada como nueva, sin lo que sólo significa algo en un usado", () => {
    const row = publicNewCar(car({ official: true, priceFrom: true }))!;
    expect(row).toMatchObject({ condition: "new", km: 0, official: true, priceFrom: true, newPrice: null, opportunity: null, reference: null, risks: [] });
    expect(JSON.stringify(row)).not.toContain("sellerId");
  });
  it("la ficha suma puertas, color, fotos y datos técnicos sin tocar el precio ni las marcas del aviso", () => {
    const row = publicNewCar(attachBodyType([withNewCarDetail(car({ price: 20_000 }), detail())])[0]!)!;
    expect(row).toMatchObject({ price: 20_000, priceUsd: 20_000, flags: [], risks: [], doors: 5, color: "blanco" });
    expect(row.pictures).toHaveLength(2);
    expect(row.specs?.powerHp).toBe(116);
    expect(JSON.stringify(row)).not.toContain("60 cuotas");
  });
  it("lleva costos, repuestos y teléfono, como un usado, y nada si la corrida no los tiene", () => {
    const listing = car();
    const ownership: PublicCarOwnership = { patente: { annualUyu: 34_284, basis: "new", adverts: null, sellers: null }, monthly: { soa12: 11_000 } };
    const parts = { ease: "facil", cost: "promedio" } as unknown as PublicCarPartsGrade;
    const context = {
      now: NOW, generatedAt: NOW.toISOString(), usdUyu: 40, lastReadAt: null, reportedTotal: null, prices: newCarPrices([]), used: usedCarPrices([], NOW),
    };
    const full = buildNewCarCatalog([listing], { ...context, ownershipOf: () => ownership, partsOf: () => parts, contactKeys: new Set([listing.key]) }).listings[0]!;
    expect(full).toMatchObject({ hasContact: true, ownership, parts });
    expect(buildNewCarCatalog([listing], context).listings[0]).toMatchObject({ hasContact: false, ownership: null, parts: null });
  });
  it("arma el modelo con su «desde» y el usado de ese mismo año, y deja fuera lo que ya no se ve", () => {
    const rows = [car({ priceUsd: 20_000 }), car({ priceUsd: 20_500 }), car({ key: "viejo", priceUsd: 19_900, lastSeen: "2026-12-01T00:00:00.000Z" })];
    const usedCars = [[2026, 16_000], [2026, 17_000], [2026, 18_000], [2023, 14_000], [2023, 14_000], [2023, 14_000]]
      .map(([year, priceUsd]) => car({ year, priceUsd, km: 9_000, kmQuality: "ok" }));
    const { listings, meta } = buildNewCarCatalog(rows, {
      now: NOW, generatedAt: NOW.toISOString(), usdUyu: 40, lastReadAt: NOW.toISOString(), reportedTotal: 3, prices: newCarPrices(rows.slice(0, 2)),
      used: usedCarPrices(usedCars, NOW),
    });
    expect(listings).toHaveLength(2);
    expect(listings[0]!.usedPrice).toMatchObject({ priceUsd: 17_000, year: 2026 });
    expect(meta).toMatchObject({ key: "uy-cars-new", listings: 2 });
    expect(meta.models).toEqual([{
      slug: "chevrolet-onix", brandSlug: "chevrolet", brand: "Chevrolet", model: "Onix", listings: 2, sellers: 2, fromUsd: 20_000, fromYear: 2026,
      used: { year: 2026, medianUsd: 17_000, n: 3, gap: 0.15 },
    }]);
  });
});
