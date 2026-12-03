import { describe, expect, it } from "vitest";
import { attachDimensions, consensusDimensions, statedDimensions } from "../../classes/autos/dimensions";
import type { CarDetail, CarListing } from "../../classes/autos/types";

const detail = (size: string | null, wheelbase: string | null = "2640 mm"): CarDetail => ({
  readAt: "2026-12-01T00:00:00.000Z", price: 25_000, currency: "USD", active: true, brand: null, model: null,
  year: null, km: null, version: null, engineText: null, sellerName: null, bodyType: null, color: null, doors: null,
  flags: [], description: "",
  specs: { ...(size ? { "Largo x Altura x Ancho": size } : {}), ...(wheelbase ? { "Distancia entre ejes": wheelbase } : {}) },
});

const car = (overrides: Partial<CarListing> = {}): CarListing =>
  ({
    key: "ml-MLU1", id: "MLU1", source: "mercadolibre", sourceName: "Mercado Libre",
    brandId: "1", brand: "Toyota", modelId: "2", model: "Corolla Cross", brandSlug: "toyota", modelSlug: "corolla-cross",
    // Un modelo sin referencia externa: lo que se prueba es el consenso de las fichas.
    marketSlug: "toyota-sin-referencia", title: "Toyota Corolla Cross 1.8 Hybrid", year: 2021, km: 31_000, price: 29_990,
    currency: "USD", priceUsd: 29_990, priceConverted: false, transmission: "automatica", fuel: "hibrido",
    neighborhood: null, department: "Montevideo", sellerType: "dealer", sellerId: null, picture: null,
    pictureCount: null, permalink: "https://auto.mercadolibre.com.uy/MLU-1", observedAt: "2026-12-01T00:00:00.000Z",
    engine: "1.8", trim: null, trimLabel: null, kmQuality: "ok", flags: [], firstSeen: "2026-11-28T00:00:00.000Z",
    lastSeen: "2026-12-01T00:00:00.000Z", priceDrop: null, detail: null, reference: null, body: { type: "suv", basis: "advert" },
    ...overrides,
  }) as CarListing;

/** `n` avisos de Mercado Libre, cada uno de un vendedor distinto, con la misma ficha. */
const sheets = (n: number, size: string, overrides: Partial<CarListing> = {}): CarListing[] =>
  Array.from({ length: n }, (_, index) =>
    car({ key: `ml-MLU${index}`, id: `MLU${index}`, sellerId: `s${index}`, detail: detail(size), ...overrides }));
const facebook = (overrides: Partial<CarListing> = {}): CarListing =>
  car({ key: "fb-1", id: "1", source: "facebook", sellerId: "fb", detail: null, ...overrides });

describe("statedDimensions", () => {
  it("reads Mercado Libre's sheet in millimetres", () => {
    expect(statedDimensions(car({ detail: detail("4460 mm x 1620 mm x 1825 mm") }))).toEqual({
      lengthMm: 4460, heightMm: 1620, widthMm: 1825, wheelbaseMm: 2640,
    });
  });
  it("needs both length and height to draw the car", () => {
    expect(statedDimensions(car({ detail: detail(null) }))).toBeNull();
    expect(statedDimensions(car({ detail: null }))).toBeNull();
  });
});

describe("consensusDimensions", () => {
  const sheet = (lengthMm: number) => ({ lengthMm, heightMm: 1620, widthMm: 1825, wheelbaseMm: 2640 });
  it("needs three sellers", () => {
    expect(consensusDimensions([[sheet(4460)], [sheet(4460)]])).toBeNull();
    expect(consensusDimensions([[sheet(4460)], [sheet(4460)], [sheet(4470)]])?.lengthMm).toBe(4460);
  });
  it("abstains when the sheets disagree, which is two generations under one name", () => {
    expect(consensusDimensions([[sheet(4460)], [sheet(4460)], [sheet(4180)], [sheet(4180)]])).toBeNull();
  });
  it("counts a seller once however many cars they list", () => {
    // Ten copies of one dealer's sheet are one sheet: two sellers are not enough.
    expect(consensusDimensions([Array.from({ length: 10 }, () => sheet(4460)), [sheet(4460)]])).toBeNull();
  });
});

describe("attachDimensions", () => {
  it("keeps the advert's own sheet", () => {
    const [own] = attachDimensions([car({ detail: detail("4460 mm x 1620 mm x 1825 mm") })]);
    expect(own!.dimensions).toMatchObject({ lengthMm: 4460, basis: "advert", sellers: null });
  });

  it("gives an advert without a sheet its model's, same year first", () => {
    const out = attachDimensions([...sheets(3, "4460 mm x 1620 mm x 1825 mm"), facebook()]);
    expect(out.at(-1)!.dimensions).toMatchObject({ lengthMm: 4460, heightMm: 1620, basis: "model_year", sellers: 3 });
  });

  it("falls back to the neighbouring years, never further than two", () => {
    const out = attachDimensions([...sheets(3, "4460 mm x 1620 mm x 1825 mm", { year: 2023 }), facebook()]);
    expect(out.at(-1)!.dimensions).toMatchObject({ basis: "model", sellers: 3 });
    expect(attachDimensions([...sheets(3, "4460 mm x 1620 mm x 1825 mm", { year: 2024 }), facebook()]).at(-1)!.dimensions).toBeNull();
  });

  it("never lends a hatch's sheet to the sedan with the same name", () => {
    const out = attachDimensions([...sheets(4, "4160 mm x 1470 mm x 1730 mm", { body: { type: "hatchback", basis: "advert" } }), facebook({ body: { type: "sedan", basis: "advert" } })]);
    expect(out.at(-1)!.dimensions).toBeNull();
  });

  it("publishes nothing without enough sellers", () => {
    expect(attachDimensions([...sheets(2, "4460 mm x 1620 mm x 1825 mm"), facebook()]).at(-1)!.dimensions).toBeNull();
  });

  // La ficha de Mercado Libre del Celerio es la del Grand Vitara: 4,76 m para un auto de 3,60.
  const celerio = { marketSlug: "suzuki-celerio", year: 2016, body: { type: "hatchback", basis: "advert" } } as const;
  it("trusts the generation's reference over a sheet that contradicts it, and says what the sheet said", () => {
    const [own] = attachDimensions([car({ ...celerio, detail: detail("4760 mm x 1740 mm x 1810 mm") })]);
    expect(own!.dimensions).toMatchObject({ lengthMm: 3600, basis: "reference", sellers: null, article: "Suzuki Celerio", statedLengthMm: 4760 });
    const everyone = attachDimensions([...sheets(6, "4760 mm x 1740 mm x 1810 mm", celerio), facebook(celerio)]);
    expect(everyone.at(-1)!.dimensions).toMatchObject({ lengthMm: 3600, basis: "reference", statedLengthMm: null });
  });

  it("keeps the advert's own sheet when the reference agrees, and uses the reference when there is no sheet", () => {
    const [own] = attachDimensions([car({ ...celerio, detail: detail("3600 mm x 1560 mm x 1600 mm") })]);
    expect(own!.dimensions?.basis).toBe("advert");
    expect(attachDimensions([facebook(celerio)])[0]!.dimensions).toMatchObject({ lengthMm: 3600, basis: "reference" });
  });

  it("drops a sheet whose length is close but whose height is another car's", () => {
    const tiggo: Partial<CarListing> = { brand: "Chery", model: "Tiggo 2", marketSlug: "chery-tiggo-2", year: 2020 };
    const [other, own] = attachDimensions([
      car({ ...tiggo, detail: detail("4390 mm x 1705 mm x 1765 mm") }),
      car({ ...tiggo, key: "ml-2", detail: detail("4390 mm x 1580 mm x 1765 mm") }),
    ]);
    expect(other!.dimensions).toMatchObject({ lengthMm: 4200, basis: "reference", statedLengthMm: 4390 });
    // Con el alto del modelo, el mismo largo está dentro del margen: manda la ficha.
    expect(own!.dimensions).toMatchObject({ lengthMm: 4390, basis: "advert" });
  });

  it("uses the three-door length when the advert declares three doors", () => {
    const vitara: Partial<CarListing> = { brand: "Suzuki", model: "Grand Vitara", marketSlug: "suzuki-grand-vitara", year: 2009 };
    const lengths = attachDimensions([facebook({ ...vitara, doors: 3 }), facebook({ ...vitara, doors: 5 }), facebook({ ...vitara, doors: null })]);
    expect(lengths.map(item => item.dimensions?.lengthMm)).toEqual([3978, 4500, 4500]);
  });

  it("drops a sheet that is another model's template, without a reference to say so", () => {
    const out = attachDimensions([...sheets(6, "3600 mm x 1560 mm x 1600 mm"), car({ key: "ml-raro", sellerId: "raro", detail: detail("4760 mm x 1740 mm x 1810 mm") })]);
    expect(out.at(-1)!.dimensions).toMatchObject({ lengthMm: 3600, basis: "model_year" });
  });
});
