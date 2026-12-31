// IMPORTANT 2: classes/figures/bands.ts's BASELINE and app/server/utils/uyFiguresFallback.ts's
// UY_FIGURES_FALLBACK carry the same four numbers (salarioMinimo, bpc, boletoStm, inflacionAnual)
// by hand, with nothing to catch them drifting apart. If the salario mínimo changes and only one
// copy gets updated, /salud-financiera shows a different number depending on whether the backend
// is reachable. Same technique as tests/debt/caps.test.ts's sibling parity checks
// (tests/aduana/baseline.test.ts, tests/banks/entities.test.ts, tests/loans/catalog.test.ts):
// read the app's copy straight out of its source file so this test needs no build step across the
// two packages.
import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { BASELINE_FIGURES, BOLETO_STEPS, MINIMUM_WAGE_STEPS } from "../../classes/figures/bands";

const FALLBACK_PATH = path.join(__dirname, "..", "..", "app", "server", "utils", "uyFiguresFallback.ts");
const BOLETO_PATH = path.join(__dirname, "..", "..", "app", "utils", "boletoMontevideo.ts");
const SMN_PATH = path.join(__dirname, "..", "..", "app", "utils", "salarioMinimoVigente.ts");

/** Read a `key: 123,` numeric field straight out of the app's unreachable-backend fallback copy. */
function appFallbackConstant(name: string): number {
  const src = fs.readFileSync(FALLBACK_PATH, "utf8");
  const m = new RegExp(`\\b${name}:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(src);
  if (!m) throw new Error(`${name} not found in app/server/utils/uyFiguresFallback.ts`);
  return Number(m[1]);
}

/** Los tramos del salario mínimo del app, leídos de su fuente. */
function appMinimumWageSteps(): Array<{ from: string; amount: number }> {
  const src = fs.readFileSync(SMN_PATH, "utf8");
  return [...src.matchAll(/desde: '(\d{4}-\d{2}-\d{2})',[^}]*?mensual: (\d+)/g)].map((m) => ({ from: m[1], amount: Number(m[2]) }));
}

/** El boleto de 1 hora con tarjeta de cada tarifa del app, leído de su fuente. */
function appBoletoSteps(): Array<{ from: string; amount: number }> {
  const src = fs.readFileSync(BOLETO_PATH, "utf8");
  return [...src.matchAll(/desde: '(\d{4}-\d{2}-\d{2})',[^}]*?conTarjeta: conTarjeta\(\{\s*unaHora: ([\d.]+)/g)].map((m) => ({
    from: m[1],
    amount: Number(m[2]),
  }));
}

describe("figures baseline parity", () => {
  it("never diverges from the app's unreachable-backend fallback copy", () => {
    // El salario mínimo cambia solo por fecha en los dos lados: se compara la escala entera.
    expect(appMinimumWageSteps()).toEqual(MINIMUM_WAGE_STEPS.map(({ from, amount }) => ({ from, amount })));
    expect(fs.readFileSync(FALLBACK_PATH, "utf8")).toContain("salarioMinimo: smnEn(now).vigente.mensual");
    expect(BASELINE_FIGURES.bpc).toBe(appFallbackConstant("bpc"));
    // El boleto también cambia solo por fecha.
    expect(appBoletoSteps()).toEqual(BOLETO_STEPS.map(({ from, amount }) => ({ from, amount })));
    expect(fs.readFileSync(FALLBACK_PATH, "utf8")).toContain("boletoStm: precioBoleto(boletoEn(now).vigente.conTarjeta, 'una-hora')");
    expect(BASELINE_FIGURES.inflacionAnual).toBe(appFallbackConstant("inflacionAnual"));
  });
});
