// Lo que la tarea 2 le agregó al núcleo estadístico después de medir el tamaño de cada test sobre
// series simuladas sin tendencia (ver el encabezado de classes/markettrends/verdict.ts).
import { describe, expect, it } from "vitest";
import { driftTest, fixedBCriticalValue, mannKendall, mannKendallAr1, median, pairwiseSlopes, pelt, senSlope, theilSen, twoSidedP } from "../../classes/markettrends/stats";
import { gaussian, mulberry32 } from "./rng";

function ar1(seed: number, n: number, phi: number, sd: number): number[] {
  const rng = mulberry32(seed);
  const out: number[] = [];
  let e = gaussian(rng) * sd;
  const innovation = sd * Math.sqrt(1 - phi * phi);
  for (let i = 0; i < n; i += 1) {
    if (i > 0) e = phi * e + innovation * gaussian(rng);
    out.push(e);
  }
  return out;
}

describe("theilSen with non-finite values", () => {
  it("drops non-finite (x, y) pairs together, so x stays aligned", () => {
    const y = [1, Number.NaN, 5, 7, Number.POSITIVE_INFINITY, 11];
    const x = [0, 1, 2, 3, 4, 5];
    // Remaining pairs (0,1) (2,5) (3,7) (5,11): exactly y = 2x + 1.
    expect(theilSen(y, x)).toEqual({ slope: 2, intercept: 1 });
    const xBad = [0, 1, Number.NaN, 3, 4, 5];
    // Pair (2,5) also leaves: (0,1) (3,7) (5,11) still on y = 2x + 1.
    expect(theilSen(y, xBad)).toEqual({ slope: 2, intercept: 1 });
  });
  it("without x, positions are those of the input", () => {
    expect(theilSen([1, Number.NaN, 5]).slope).toBe(2);
  });
});

describe("senSlope (quickselect)", () => {
  it("equals the median of the sorted pairwise slopes, odd and even counts, with ties", () => {
    const rng = mulberry32(21);
    for (let n = 2; n <= 40; n += 1) {
      const y = Array.from({ length: n }, () => Math.round(gaussian(rng) * 3));
      const x = Array.from({ length: n }, (_, i) => i + (i % 5 === 0 ? 0 : 1));
      // "+ 0" folds -0 into 0: the sort and the selection may land on different zeros.
      expect(senSlope(y) + 0).toBe(median(pairwiseSlopes(y)) + 0);
      expect(senSlope(y, x) + 0).toBe(median(pairwiseSlopes(y, x)) + 0);
    }
    expect(senSlope([])).toBe(0);
    expect(senSlope([1, 2], [3, 3])).toBe(0);
    expect(senSlope(Array.from({ length: 30 }, (_, i) => 2 * i))).toBe(2);
  });
});

describe("mannKendallAr1 (variance correction with the AR(1) upper bound)", () => {
  it("is never less conservative than plain Mann-Kendall", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const y = ar1(seed, 60, 0.6, 1);
      const plain = mannKendall(y);
      const vc = mannKendallAr1(y);
      expect(vc.s).toBe(plain.s);
      expect(vc.varS).toBeGreaterThanOrEqual(plain.varS);
      expect(vc.factor).toBeGreaterThanOrEqual(1);
      expect(vc.phiUpper).toBeGreaterThanOrEqual(0);
      expect(vc.phiUpper).toBeLessThanOrEqual(0.995);
    }
  });
  it("still sees a clean trend", () => {
    const y = Array.from({ length: 40 }, (_, i) => i * 0.01 + 0.002 * Math.sin(i * 1.7));
    expect(mannKendallAr1(y).p).toBeLessThan(1e-3);
  });
  it("degenerate input stays finite with p = 1", () => {
    for (const y of [[], [1], [1, 2], [3, 3, 3, 3], [1, Number.NaN, 1]]) {
      const r = mannKendallAr1(y);
      expect(r.p).toBe(1);
      expect(Number.isFinite(r.z) && Number.isFinite(r.varS) && Number.isFinite(r.factor)).toBe(true);
    }
  });
});

describe("driftTest fixed-b p-value", () => {
  it("Kiefer-Vogelsang Bartlett critical value: 1.96 at b = 0, larger as b grows", () => {
    expect(fixedBCriticalValue(0)).toBeCloseTo(1.96, 2);
    expect(fixedBCriticalValue(0.1)).toBeCloseTo(1.959963984540054 + 0.29694 + 0.00416 - 0.0005324, 12);
    expect(fixedBCriticalValue(0.2)).toBeGreaterThan(fixedBCriticalValue(0.1));
  });
  it("pFixedB is 0.05 exactly at the fixed-b critical value and never below the normal p", () => {
    const rng = mulberry32(5);
    const r = Array.from({ length: 29 }, () => 0.004 * gaussian(rng) + 0.001);
    const d = driftTest(r);
    expect(d.lag).toBe(3);
    expect(d.pFixedB).toBeGreaterThanOrEqual(d.p);
    const cv = fixedBCriticalValue((d.lag + 1) / d.n);
    // Rescaling t by 1.96/cv maps the fixed-b 5 % critical value onto the normal one.
    expect(d.pFixedB).toBeCloseTo(twoSidedP((d.t * 1.959963984540054) / cv), 14);
    expect(Math.abs(d.t) >= cv).toBe(d.pFixedB <= 0.05);
  });
  it("degenerate input: pFixedB = p", () => {
    expect(driftTest([]).pFixedB).toBe(1);
    expect(driftTest(Array(10).fill(0.001)).pFixedB).toBe(0);
  });
});

describe("pelt: indices, costs, frozen stretches", () => {
  it("returns positions of the INPUT array when non-finite values are dropped", () => {
    const rng = mulberry32(11);
    const y = [...Array.from({ length: 50 }, () => gaussian(rng)), ...Array.from({ length: 50 }, () => 3 + gaussian(rng))];
    const clean = pelt(y, { minSize: 14 });
    expect(clean).toHaveLength(1);
    const withNaN = [Number.NaN, Number.NaN, Number.NaN, ...y.slice(0, 20), Number.NaN, ...y.slice(20)];
    const mapped = pelt(withNaN, { minSize: 14 });
    expect(mapped).toHaveLength(1);
    // Every NaN sits before the change, so the change moves by exactly 4 positions.
    expect(mapped[0]).toBe(clean[0]! + 4);
    expect(Number.isFinite(withNaN[mapped[0]!]!)).toBe(true);
  });
  it("mean cost finds a shift of mean and ignores a frozen (zero-variance) stretch", () => {
    const rng = mulberry32(12);
    const shift = [...Array.from({ length: 50 }, () => gaussian(rng)), ...Array.from({ length: 50 }, () => 3 + gaussian(rng))];
    const found = pelt(shift, { minSize: 14, cost: "mean", penalty: 3 * Math.log(100) });
    expect(found).toHaveLength(1);
    expect(Math.abs(found[0]! - 50)).toBeLessThanOrEqual(3);
    // Daily returns of a board that did not move for 25 days: zeros in the middle of noise.
    const frozen = Array.from({ length: 100 }, (_, i) => (i >= 40 && i < 65 ? 0 : gaussian(rng)));
    expect(pelt(frozen, { minSize: 14, cost: "mean", penalty: 3 * Math.log(100) })).toEqual([]);
    // The mean-and-variance cost is the one that splits it: why detectRegime does not use it.
    expect(pelt(frozen, { minSize: 14 }).length).toBeGreaterThan(0);
  });
  it("linear cost finds a kink in a trend and accepts explicit x", () => {
    const rng = mulberry32(13);
    const y = Array.from({ length: 80 }, (_, i) => 0.002 * gaussian(rng) + (i >= 40 ? (i - 40) * 0.001 : 0));
    const found = pelt(y, { minSize: 14, cost: "linear", penalty: 9 * Math.log(80) });
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(Math.abs(found[found.length - 1]! - 40)).toBeLessThanOrEqual(5);
    const x = y.map((_, i) => i * 2);
    expect(pelt(y, { minSize: 14, cost: "linear", penalty: 9 * Math.log(80), x })).toEqual(found);
    // A straight line with noise has nothing to split.
    const line = Array.from({ length: 80 }, (_, i) => i * 0.001 + 0.002 * gaussian(rng));
    expect(pelt(line, { minSize: 14, cost: "linear", penalty: 9 * Math.log(80) })).toEqual([]);
  });
});
