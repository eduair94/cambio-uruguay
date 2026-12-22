import { describe, expect, it } from "vitest";
import { compareSlug, coveredBy, EMPTY_CRITERIA, searchSlug, snapKm, snapPrice, validYear } from "../../classes/carquestions/criteria";

const c = (extra: Partial<typeof EMPTY_CRITERIA>) => ({ ...EMPTY_CRITERIA, ...extra });

describe("criterios de una pregunta de autos", () => {
  it("lleva montos y kilómetros parecidos al mismo escalón", () => {
    expect([9_800, 10_000, 10_500].map(snapPrice)).toEqual([10_000, 10_000, 10_000]);
    expect(snapKm(95_000)).toBe(100_000);
  });

  it("descarta lo que no puede ser un auto", () => {
    expect([null, "10000", 500, 900_000, Number.NaN].map(snapPrice)).toEqual([null, null, null, null, null]);
    expect(validYear(2050, 2026)).toBeNull();
    expect(validYear(2020, 2026)).toBe(2020);
  });

  it("arma una URL estable y con concordancia", () => {
    expect(searchSlug(c({ transmission: "automatica", priceMax: 10_000, yearMin: 2020 }))).toBe(
      "autos-automaticos-hasta-10000-dolares-desde-2020"
    );
    expect(searchSlug(c({ body: "suv", fuel: "hibrido", transmission: "automatica" }))).toBe("camionetas-suv-hibridas-automaticas");
    expect(searchSlug(c({ model: "suzuki-swift", transmission: "automatica" }))).toBe("suzuki-swift-automatico");
  });

  it("dos modelos son una sola página en cualquier orden", () => {
    expect(compareSlug(["hyundai-hb20", "chevrolet-onix"])).toBe(compareSlug(["chevrolet-onix", "hyundai-hb20"]));
  });

  it("no compite con las páginas por modelo y por presupuesto", () => {
    expect(coveredBy(EMPTY_CRITERIA)).toBe("/que-auto-comprar-uruguay");
    expect(coveredBy(c({ model: "honda-civic" }))).toBe("/autos-usados-uruguay/precios/honda-civic");
    expect(coveredBy(c({ priceMax: 9_000 }))).toBe("/autos-usados-uruguay/hasta-10000-dolares");
    expect(coveredBy(c({ yearMin: 2018 }))).toBe("/autos-usados-uruguay");
    expect(coveredBy(c({ fuel: "electrico" }))).toBeNull();
    expect(coveredBy(c({ priceMax: 9_000, transmission: "automatica" }))).toBeNull();
  });
});
