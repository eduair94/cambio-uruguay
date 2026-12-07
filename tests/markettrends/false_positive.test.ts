// Criterio de aceptación del spec §5: el procedimiento completo, corrido sobre series simuladas SIN
// tendencia, tiene que dar ≤ 5 % de veredictos falsos. Dos varas por escenario:
//  - por serie (p ≤ 0,05 y materialidad, sin BH) ≤ 6 %: el tamaño del test solo, que es lo que
//    importa cuando una corrida tiene pocas cohortes y BH casi no corrige;
//  - el procedimiento (evaluateWindow + applyFdr de a 100 series = una corrida) ≤ 5 %.
// Y para el cambio de régimen: ≤ 5 % de series con un cambio publicado.
// Todo sembrado: el resultado es el mismo en cada corrida. TREND_SIM_REPORT=1 imprime las tasas.
import { describe, expect, it } from "vitest";
import { applyFdr, detectRegime, evaluateWindow } from "../../classes/markettrends/verdict";
import { TREND_MATERIALITY_PER_MONTH, type DayValue } from "../../classes/markettrends/types";
import { gaussian, mulberry32, type Rng } from "./rng";

const BASE = Date.UTC(2026, 8, 18);
const DAYS = Array.from({ length: 400 }, (_, i) => new Date(BASE + i * 86_400_000).toISOString().slice(0, 10));
const dayAt = (i: number): string => DAYS[i]!;
const report = process.env.TREND_SIM_REPORT === "1";

/** Stationary AR(1) with marginal s.d. `sd` (so φ changes the persistence, not the amplitude). */
function ar1(rng: Rng, n: number, phi: number, sd: number): number[] {
  const out: number[] = [];
  let e = gaussian(rng) * sd;
  const innovation = sd * Math.sqrt(1 - phi * phi);
  for (let i = 0; i < n; i += 1) {
    if (i > 0) e = phi * e + innovation * gaussian(rng);
    out.push(e);
  }
  return out;
}

/** Market median: level 30 000 × exp(AR(1) noise, marginal s.d. 2 %), 40 listings a day. */
function marketSeries(rng: Rng, days: number, phi: number): DayValue[] {
  return ar1(rng, days, phi, 0.02).map((e, i) => ({ d: dayAt(i), v: 30_000 * Math.exp(e), n: 40 }));
}

/** FX random walk, daily σ 0.004 (USD-like); with `garch`, GARCH(1,1) α 0.1 β 0.85, same variance. */
function fxSeries(rng: Rng, days: number, garch: boolean): DayValue[] {
  const unconditional = 0.004 ** 2;
  let h = unconditional;
  let prev = 0;
  let lvl = Math.log(40);
  const out: DayValue[] = [{ d: dayAt(0), v: 40, n: 1 }];
  for (let i = 1; i < days; i += 1) {
    if (garch) h = unconditional * 0.05 + 0.1 * prev * prev + 0.85 * h;
    prev = Math.sqrt(h) * gaussian(rng);
    lvl += prev;
    out.push({ d: dayAt(i), v: Math.exp(lvl), n: 1 });
  }
  return out;
}

function falseRates(series: DayValue[][], days: number, kind: "market" | "fx"): { perSeries: number; pipeline: number } {
  const results = series.map((s) => evaluateWindow(s, days, kind));
  expect(results.every((r) => r.eligible)).toBe(true);
  const perSeries = results.filter((r) => r.p <= 0.05 && Math.abs(r.ratePerMonth) >= TREND_MATERIALITY_PER_MONTH).length / results.length;
  let flagged = 0;
  for (let b = 0; b < results.length; b += 100) {
    flagged += applyFdr(results.slice(b, b + 100)).filter((r) => r.verdict !== "sin-tendencia").length;
  }
  return { perSeries, pipeline: flagged / results.length };
}

const SIMS = 1000;
/** FX regime runs PELT on 364 returns (O(n²) when there is no change): 400 series keep it fast. */
const FX_REGIME_SIMS = 400;

describe("false verdicts on series without trend", () => {
  for (const phi of [0, 0.6, 0.9]) {
    it(`market, AR(1) φ = ${phi}: windows 30/60/90`, () => {
      for (const days of [30, 60, 90]) {
        const rng = mulberry32(10_000 + days * 7 + Math.round(phi * 100));
        const series = Array.from({ length: SIMS }, () => marketSeries(rng, days, phi));
        const r = falseRates(series, days, "market");
        if (report) console.log(`market φ=${phi} ${days}d`, r);
        expect(r.perSeries).toBeLessThanOrEqual(0.06);
        expect(r.pipeline).toBeLessThanOrEqual(0.05);
      }
    });
  }

  for (const garch of [false, true]) {
    it(`fx, random walk σ 0.004${garch ? " with GARCH volatility" : ""}: windows 30/90/365`, () => {
      for (const days of [30, 90, 365]) {
        const rng = mulberry32(20_000 + days + (garch ? 1 : 0));
        const series = Array.from({ length: SIMS }, () => fxSeries(rng, days, garch));
        const r = falseRates(series, days, "fx");
        if (report) console.log(`fx ${garch ? "garch" : "rw"} ${days}d`, r);
        expect(r.perSeries).toBeLessThanOrEqual(0.06);
        expect(r.pipeline).toBeLessThanOrEqual(0.05);
      }
    });
  }
});

describe("false regime changes on series without trend", () => {
  const share = (series: DayValue[][], kind: "market" | "fx"): number => series.filter((s) => detectRegime(s, kind) !== null).length / series.length;

  for (const phi of [0, 0.6, 0.9]) {
    it(`market, AR(1) φ = ${phi}, 90 days`, () => {
      const rng = mulberry32(30_000 + Math.round(phi * 100));
      const r = share(
        Array.from({ length: SIMS }, () => marketSeries(rng, 90, phi)),
        "market",
      );
      if (report) console.log(`regime market φ=${phi}`, r);
      expect(r).toBeLessThanOrEqual(0.05);
    });
  }

  it("market with a frozen stretch (20 days with the same median)", () => {
    const rng = mulberry32(30_500);
    const series = Array.from({ length: SIMS }, () => {
      const s = marketSeries(rng, 90, 0.6);
      for (let i = 40; i < 60; i += 1) s[i] = { ...s[i]!, v: s[39]!.v };
      return s;
    });
    const r = share(series, "market");
    if (report) console.log("regime market frozen", r);
    expect(r).toBeLessThanOrEqual(0.05);
  });

  for (const garch of [false, true]) {
    it(`fx, random walk${garch ? " with GARCH volatility" : ""}, 365 days`, () => {
      const rng = mulberry32(31_000 + (garch ? 1 : 0));
      const r = share(
        Array.from({ length: FX_REGIME_SIMS }, () => fxSeries(rng, 365, garch)),
        "fx",
      );
      if (report) console.log(`regime fx ${garch ? "garch" : "rw"}`, r);
      expect(r).toBeLessThanOrEqual(0.05);
    });
  }
});
