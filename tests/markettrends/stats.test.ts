import { describe, expect, it } from "vitest";
import {
  benjaminiHochberg,
  driftTest,
  mannKendall,
  normalCdf,
  pelt,
  theilSen,
  twoSidedP,
} from "../../classes/markettrends/stats";
import { gaussian, mulberry32 } from "./rng";

const allFinite = (o: object): boolean => Object.values(o).every((v) => typeof v === "number" && Number.isFinite(v));

describe("normalCdf / twoSidedP", () => {
  it("matches reference values of the standard normal", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 15);
    expect(normalCdf(1)).toBeCloseTo(0.8413447460685429, 12);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 12);
    expect(normalCdf(-3)).toBeCloseTo(0.0013498980316301, 14);
    expect(normalCdf(-10)).toBeGreaterThan(0);
    expect(normalCdf(-10) / 7.619853024160527e-24).toBeCloseTo(1, 6);
  });
  it("two-sided p is symmetric and capped at 1", () => {
    expect(twoSidedP(1.96)).toBeCloseTo(0.04999579029644087, 12);
    expect(twoSidedP(-1.96)).toBe(twoSidedP(1.96));
    expect(twoSidedP(0)).toBe(1);
    expect(twoSidedP(Number.NaN)).toBe(1);
  });
});

describe("mannKendall", () => {
  it("strict increasing 1..10", () => {
    const r = mannKendall([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(r.s).toBe(45);
    expect(r.varS).toBe(125);
    expect(r.z).toBeCloseTo(3.9355, 3);
    expect(r.p).toBeLessThan(1e-4);
    expect(r.n).toBe(10);
  });
  it("constant series: s = 0, p = 1, no NaN", () => {
    const r = mannKendall([5, 5, 5, 5, 5, 5]);
    expect(r.s).toBe(0);
    expect(r.p).toBe(1);
    expect(allFinite(r)).toBe(true);
    const h = mannKendall([5, 5, 5, 5, 5, 5], { hamedRao: true });
    expect(h.p).toBe(1);
    expect(allFinite(h)).toBe(true);
  });
  it("tie-corrected variance", () => {
    const r = mannKendall([1, 2, 2, 3, 3, 3, 4]);
    expect(r.varS).toBeCloseTo((7 * 6 * 19 - (2 * 1 * 9 + 3 * 2 * 11)) / 18, 12);
  });
  it("degenerate inputs stay finite", () => {
    for (const y of [[], [1], [1, 2], [2, 1, 2]]) {
      expect(allFinite(mannKendall(y))).toBe(true);
      expect(allFinite(mannKendall(y, { hamedRao: true }))).toBe(true);
    }
  });
  it("Hamed-Rao matches a numpy/scipy port of pyMannKendall's hamed_rao_modification_test", () => {
    // Reference computed with numpy.correlate + scipy.stats.rankdata/norm on the same series.
    const x = Array.from({ length: 60 }, (_, i) => Math.sin(i * 0.3) * 5 + i * 0.02 + ((i * 7919) % 13) / 4);
    const r = mannKendall(x, { hamedRao: true });
    expect(r.s).toBe(-96);
    expect(r.varS).toBeCloseTo(31592.375276657312, 8);
    expect(r.z).toBeCloseTo(-0.5344812389752722, 12);
    expect(r.p).toBeCloseTo(0.5930086260948089, 12);
    expect(mannKendall(x).varS).toBeCloseTo(24583.333333333332, 8);
  });
  it("Hamed-Rao widens the variance of an autocorrelated series without trend", () => {
    const rng = mulberry32(20261129);
    const y: number[] = [];
    let prev = 0;
    for (let i = 0; i < 120; i += 1) {
      prev = 0.8 * prev + gaussian(rng);
      y.push(prev);
    }
    const plain = mannKendall(y);
    const hr = mannKendall(y, { hamedRao: true });
    expect(hr.s).toBe(plain.s);
    expect(hr.varS).toBeGreaterThan(plain.varS);
    expect(hr.p).toBeGreaterThanOrEqual(plain.p);
  });
});

describe("theilSen", () => {
  it("ignores one outlier on y = 2x + 1", () => {
    const y = Array.from({ length: 10 }, (_, x) => 2 * x + 1);
    y[5] = 100;
    const r = theilSen(y);
    expect(r.slope).toBe(2);
    expect(r.intercept).toBe(1);
  });
  it("accepts explicit x and stays finite on degenerate input", () => {
    expect(theilSen([3, 5, 7], [10, 20, 30]).slope).toBeCloseTo(0.2, 12);
    expect(allFinite(theilSen([]))).toBe(true);
    expect(allFinite(theilSen([4]))).toBe(true);
    expect(theilSen([4, 6], [1, 1])).toEqual({ slope: 0, intercept: 5 });
  });
});

describe("driftTest (Newey-West)", () => {
  it("zero variance: mean ≠ 0 gives p = 0, mean = 0 gives p = 1", () => {
    const r = driftTest(Array(60).fill(0.001));
    expect(r.mean).toBe(0.001);
    expect(r.se).toBe(0);
    expect(r.p).toBe(0);
    expect(r.n).toBe(60);
    expect(allFinite(r)).toBe(true);
    const z = driftTest(Array(60).fill(0));
    expect(z.p).toBe(1);
    expect(allFinite(z)).toBe(true);
  });
  it("zero-mean noise is not a drift", () => {
    const rng = mulberry32(7);
    const r = driftTest(Array.from({ length: 500 }, () => 0.01 * gaussian(rng)));
    expect(r.p).toBeGreaterThan(0.05);
    expect(r.se).toBeGreaterThan(0);
  });
  it("matches the Bartlett-kernel HAC formula on a small series", () => {
    const x = [1, 2, 3, 4];
    // mean 2.5, e = [-1.5,-0.5,0.5,1.5]; lag 1: g0 = 5/4, g1 = (0.75 - 0.25 + 0.75)/4 = 0.3125
    // S = 1.25 + 2 * 0.5 * 0.3125 = 1.5625; se = sqrt(S / 4) = 0.625
    const r = driftTest(x, 1);
    expect(r.mean).toBe(2.5);
    expect(r.se).toBeCloseTo(0.625, 12);
    expect(r.t).toBeCloseTo(4, 12);
  });
  it("degenerate inputs stay finite", () => {
    for (const y of [[], [0.3], [0.1, 0.2]]) expect(allFinite(driftTest(y))).toBe(true);
  });
});

describe("pelt", () => {
  it("finds the one shift of mean in 50×N(0,1) + 50×N(3,1)", () => {
    const rng = mulberry32(42);
    const y = [
      ...Array.from({ length: 50 }, () => gaussian(rng)),
      ...Array.from({ length: 50 }, () => 3 + gaussian(rng)),
    ];
    const cps = pelt(y, { minSize: 14 });
    expect(cps).toHaveLength(1);
    expect(Math.abs(cps[0]! - 50)).toBeLessThanOrEqual(3);
  });
  it("no change in 100×N(0,1)", () => {
    const rng = mulberry32(43);
    expect(pelt(Array.from({ length: 100 }, () => gaussian(rng)), { minSize: 14 })).toEqual([]);
  });
  it("degenerate inputs give no change", () => {
    expect(pelt([], { minSize: 14 })).toEqual([]);
    expect(pelt(Array(40).fill(1), { minSize: 14 })).toEqual([]);
    expect(pelt([1, 2, 3], { minSize: 14 })).toEqual([]);
  });
});

describe("benjaminiHochberg", () => {
  it("adjusted q-values in input order", () => {
    const q = benjaminiHochberg([0.01, 0.04, 0.03, 0.005]);
    [0.02, 0.04, 0.04, 0.02].forEach((v, i) => expect(q[i]).toBeCloseTo(v, 12));
  });
  it("caps at 1 and treats non-finite p as 1", () => {
    expect(benjaminiHochberg([0.9, 0.95, Number.NaN])).toEqual([1, 1, 1]);
    expect(benjaminiHochberg([])).toEqual([]);
  });
});
