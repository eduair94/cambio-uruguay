import { describe, expect, it } from "vitest";
import { countGuaranteeAds } from "../../classes/rentals/guaranteeAds";

const count = (...adverts: string[]) => countGuaranteeAds(adverts);

describe("qué garantía nombra cada aviso", () => {
  it("cuenta cada una por aviso, no por mención", () => {
    const { total, shares } = count(
      "Garantía: Porto, SURA o ANDA. Otra garantía posible: Porto.",
      "Garantías: ANDA y Contaduría General de la Nación",
    );
    expect(total).toBe(2);
    expect(shares).toMatchObject({ porto: 50, sura: 50, anda: 100, cgn: 50, mapfre: 0 });
  });

  it("«aseguradoras» sin nombres vale para cualquiera; con nombres, sólo para ésas", () => {
    expect(count("Garantía: aseguradoras o ANDA").anyInsurerPct).toBe(100);
    expect(count("Garantía: aseguradoras (Porto o Mapfre)").anyInsurerPct).toBe(0);
  });

  it("la inmobiliaria que se vende como corredora no cuenta", () => {
    const { shares } = count("Somos corredores de Porto Seguro, tramitá tu garantía. Garantías: ANDA o CGN.");
    expect(shares).toMatchObject({ porto: 0, anda: 100, cgn: 100 });
  });

  it("un nombre lejos de la palabra garantía no es una garantía", () => {
    expect(count(`Garantía: ANDA. ${"x ".repeat(200)} a metros del Porto`).shares.porto).toBe(0);
  });

  it("un aviso que no dice ninguna queda afuera del total", () => {
    expect(count("Garantía a convenir", "Lindo apartamento").total).toBe(0);
    expect(count()).toMatchObject({ total: 0, anyInsurerPct: 0 });
  });
});
