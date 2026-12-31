import { describe, expect, it } from "vitest";
import { applyFigureBands, baselineFigures, BASELINE_FIGURES } from "../../classes/figures/bands";

describe("applyFigureBands", () => {
  it("takes a plausible value and records that it was updated", () => {
    const now = new Date("2027-01-02T12:00:00Z");
    const out = applyFigureBands(baselineFigures(now), { salarioMinimo: 26500, bpc: 6900 }, now);
    expect(out.figures.salarioMinimo).toBe(26500);
    expect(out.figures.bpc).toBe(6900);
    expect(out.updated.sort()).toEqual(["bpc", "salarioMinimo"]);
  });

  it("el mismo salario deja de ser una suba en julio", () => {
    const now = new Date("2027-07-01T03:00:00Z");
    const out = applyFigureBands(baselineFigures(now), { salarioMinimo: 26500, bpc: 6900 }, now);
    expect(out.figures.salarioMinimo).toBe(27150);
    expect(out.updated).toEqual(["bpc"]);
  });

  it("rejects an out-of-band value and keeps the baseline — a hallucinated number never ships", () => {
    const out = applyFigureBands(BASELINE_FIGURES, { salarioMinimo: 2_500_000, bpc: 6900 });
    expect(out.figures.salarioMinimo).toBe(BASELINE_FIGURES.salarioMinimo);
    expect(out.updated).toEqual(["bpc"]);
  });

  it("rejects nulls, strings and NaN without touching anything", () => {
    const out = applyFigureBands(BASELINE_FIGURES, { salarioMinimo: null, bpc: "6900", boletoStm: NaN });
    expect(out.updated).toEqual([]);
    expect(out.figures).toEqual(BASELINE_FIGURES);
  });

  it("rounds inflación and the bus fare to one decimal and the rest to integers", () => {
    const out = applyFigureBands(BASELINE_FIGURES, { inflacionAnual: 4.37, boletoStm: 56.48, bpc: 7000.6 });
    expect(out.figures.inflacionAnual).toBe(4.4);
    expect(out.figures.boletoStm).toBe(56.5);
    expect(out.figures.bpc).toBe(7001);
  });
});

// El guardarraíl que faltaba, y el que estuvo publicando cifras de 2024 durante meses.
//
// El 2026-09-03 la API servía salario mínimo $22.268 y BPC $6.177 —los de 2024— con `asOf` del día
// y las cuatro marcadas como actualizadas: Gemini las encontró en la web y las cuatro caían dentro
// de banda, así que el job pisó una base verificada de 2026 con datos más viejos que ella.
describe("una cifra vieja no es una actualización", () => {
  it("rechaza un valor por debajo del verificado en las que sólo suben", () => {
    const base = baselineFigures();
    const { figures, updated } = applyFigureBands(base, {
      salarioMinimo: 22268,
      bpc: 6177,
      boletoStm: 45,
    });
    expect(figures.salarioMinimo).toBe(base.salarioMinimo);
    expect(figures.bpc).toBe(base.bpc);
    expect(figures.boletoStm).toBe(base.boletoStm);
    expect(updated).toEqual([]);
  });

  it("sigue aceptando una suba, que es para lo que existe el refresco", () => {
    const base = baselineFigures();
    const { figures, updated } = applyFigureBands(base, {
      salarioMinimo: base.salarioMinimo + 1_500,
      bpc: base.bpc + 300,
    });
    expect(figures.salarioMinimo).toBe(base.salarioMinimo + 1_500);
    expect(figures.bpc).toBe(base.bpc + 300);
    expect(updated).toEqual(["salarioMinimo", "bpc"]);
  });

  it("acepta el mismo valor, que es lo que devuelve una corrida normal", () => {
    const base = baselineFigures();
    const { updated } = applyFigureBands(base, { bpc: base.bpc });
    expect(updated).toEqual(["bpc"]);
  });

  // La inflación baja de verdad: meterla en la regla congelaría el único dato que puede caer.
  it("la inflación sí puede bajar", () => {
    const base = baselineFigures();
    const { figures, updated } = applyFigureBands(base, { inflacionAnual: 2.1 });
    expect(figures.inflacionAnual).toBe(2.1);
    expect(updated).toEqual(["inflacionAnual"]);
  });
});

describe("el salario mínimo cambia el día que dice el decreto", () => {
  const on = (iso: string) => baselineFigures(new Date(iso)).salarioMinimo;

  it("pasa a 26.300 el 1/1/2027 y a 27.150 el 1/7/2027, a la medianoche de Uruguay", () => {
    expect(on("2027-01-01T02:59:00Z")).toBe(25383);
    expect(on("2027-01-01T03:00:00Z")).toBe(26300);
    expect(on("2027-06-30T12:00:00Z")).toBe(26300);
    expect(on("2027-07-01T12:00:00Z")).toBe(27150);
  });

  it("no publica un tramo antes de que rija, aunque la búsqueda lo traiga", () => {
    const now = new Date("2027-01-05T12:00:00Z");
    const early = applyFigureBands(baselineFigures(now), { salarioMinimo: 27150, bpc: 7200 }, now);
    expect(early.figures.salarioMinimo).toBe(26300);
    expect(early.updated).toEqual(["bpc"]);
    const july = new Date("2027-07-02T12:00:00Z");
    expect(applyFigureBands(baselineFigures(july), { salarioMinimo: 27150 }, july).updated).toEqual(["salarioMinimo"]);
  });

  it("el valor de 2026 deja de contar como actualización en enero", () => {
    const now = new Date("2027-01-05T12:00:00Z");
    expect(applyFigureBands(baselineFigures(now), { salarioMinimo: 25383 }, now).updated).toEqual([]);
  });
});

describe("el boleto cambia el día que dice la Intendencia", () => {
  const eve = new Date("2027-01-01T02:59:00Z");
  const day = new Date("2027-01-01T03:00:00Z");

  it("pasa a 54,50 a la medianoche de Uruguay, con sus centésimos", () => {
    expect(baselineFigures(eve).boletoStm).toBe(52);
    expect(baselineFigures(day).boletoStm).toBe(54.5);
    expect(applyFigureBands(baselineFigures(day), { boletoStm: 54.5 }, day).figures.boletoStm).toBe(54.5);
  });

  it("no publica la tarifa nueva antes de que empiece, ni vuelve a la vieja después", () => {
    expect(applyFigureBands(baselineFigures(eve), { boletoStm: 54.5 }, eve).updated).toEqual([]);
    expect(applyFigureBands(baselineFigures(eve), { boletoStm: 55 }, eve).updated).toEqual([]);
    expect(applyFigureBands(baselineFigures(day), { boletoStm: 52 }, day).updated).toEqual([]);
  });
});
