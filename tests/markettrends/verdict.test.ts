import { describe, expect, it } from "vitest";
import { advancePublished, applyFdr, detectRegime, evaluateWindow, windowSlice } from "../../classes/markettrends/verdict";
import type { DayValue, PublishedVerdict, TrendVerdict } from "../../classes/markettrends/types";
import { TREND_HYSTERESIS_RUNS } from "../../classes/markettrends/types";
import { gaussian, mulberry32 } from "./rng";

const BASE = Date.UTC(2026, 8, 18);
const dayAt = (i: number): string => new Date(BASE + i * 86_400_000).toISOString().slice(0, 10);

/** Daily points from log-levels; `skip` drops days (as a day with `med: null` is dropped). */
function series(logLevels: number[], n: number, skip: (i: number) => boolean = () => false): DayValue[] {
  const out: DayValue[] = [];
  logLevels.forEach((l, i) => {
    if (!skip(i)) out.push({ d: dayAt(i), v: Math.exp(l), n });
  });
  return out;
}

function noisyTrend(seed: number, days: number, perMonth: number, sd: number): number[] {
  const rng = mulberry32(seed);
  const perDay = Math.log(1 + perMonth) / 30;
  return Array.from({ length: days }, (_, i) => Math.log(30_000) + i * perDay + sd * gaussian(rng));
}

describe("windowSlice", () => {
  it("keeps the last `days` calendar days, asOf inclusive", () => {
    const pts = series(
      Array.from({ length: 40 }, () => 0),
      40,
    );
    const w = windowSlice(pts, 30, dayAt(39));
    expect(w).toHaveLength(30);
    expect(w[0]!.d).toBe(dayAt(10));
    expect(w[29]!.d).toBe(dayAt(39));
    expect(windowSlice(pts, 30, dayAt(20)).map((p) => p.d)).toEqual(pts.slice(0, 21).map((p) => p.d));
  });
});

describe("evaluateWindow + applyFdr (market)", () => {
  const rising = noisyTrend(42, 60, 0.01, 0.003);

  it("a rising-by-1 %/month series of 60 days with n = 40 is `sube` at ≈ 1 %/month", () => {
    const r = evaluateWindow(series(rising, 40), 60, "market");
    expect(r.eligible).toBe(true);
    expect(r.verdict).toBe("sin-tendencia"); // preliminary, before FDR
    expect(r.method).toBe("mk-ar1");
    expect(r.points).toBe(60);
    const [final] = applyFdr([r]);
    expect(final!.verdict).toBe("sube");
    expect(final!.q).not.toBeNull();
    expect(final!.ratePerMonth).toBeGreaterThan(0.007);
    expect(final!.ratePerMonth).toBeLessThan(0.013);
  });

  it("the same series with n = 20 a day is not eligible (sample)", () => {
    const r = evaluateWindow(series(rising, 20), 60, "market");
    expect(r).toMatchObject({ eligible: false, reason: "sample" });
    expect(applyFdr([r])[0]).toMatchObject({ verdict: "sin-tendencia", q: null });
  });

  it("15 of 60 days without a median → coverage 0.75 → not eligible", () => {
    const r = evaluateWindow(
      series(rising, 40, (i) => i % 4 === 1),
      60,
      "market",
    );
    expect(r.points).toBe(45);
    expect(r).toMatchObject({ eligible: false, reason: "sample" });
  });

  it("a flat series is `sin-tendencia`, and a material rate alone is not enough", () => {
    const flat = evaluateWindow(series(noisyTrend(7, 60, 0, 0.003), 40), 60, "market");
    expect(applyFdr([flat])[0]!.verdict).toBe("sin-tendencia");
    // Significant but tiny (0.1 %/month with almost no noise): below materiality.
    const tiny = evaluateWindow(series(noisyTrend(8, 60, 0.001, 0.00001), 40), 60, "market");
    const [t] = applyFdr([tiny]);
    expect(t!.q!).toBeLessThan(0.05);
    expect(t!.verdict).toBe("sin-tendencia");
  });

  it("falling series is `baja`", () => {
    const r = evaluateWindow(series(noisyTrend(9, 60, -0.02, 0.003), 40), 60, "market");
    expect(applyFdr([r])[0]!.verdict).toBe("baja");
  });

  it("BH only counts eligible results", () => {
    const ok = evaluateWindow(series(rising, 40), 60, "market");
    const bad = evaluateWindow(series(rising, 5), 60, "market");
    const out = applyFdr([bad, ok, bad]);
    expect(out[0]!.q).toBeNull();
    expect(out[2]!.q).toBeNull();
    expect(out[1]!.q).toBeCloseTo(ok.p, 12);
  });
});

describe("evaluateWindow (fx)", () => {
  it("uses the drift of daily log returns, divided by the day gap, and has no sample gate", () => {
    // +3 %/month drift, observed only on weekdays (weekend gaps), n = 1.
    const perDay = Math.log(1.03) / 30;
    const rng = mulberry32(3);
    const pts: DayValue[] = [];
    let lvl = Math.log(40);
    for (let i = 0; i < 365; i += 1) {
      lvl += perDay + 0.0005 * gaussian(rng);
      if (i % 7 !== 5 && i % 7 !== 6) pts.push({ d: dayAt(i), v: Math.exp(lvl), n: 1 });
    }
    const r = evaluateWindow(pts, 365, "fx");
    expect(r.method).toBe("drift-nw");
    expect(r.eligible).toBe(true);
    expect(r.ratePerMonth).toBeCloseTo(0.03, 2);
    expect(applyFdr([r])[0]!.verdict).toBe("sube");
  });

  it("fewer than 10 points is short", () => {
    const pts = series([0, 0.01, 0.02, 0.03, 0.04], 1);
    expect(evaluateWindow(pts, 30, "fx")).toMatchObject({ eligible: false, reason: "short" });
  });
});

describe("advancePublished (histéresis)", () => {
  const run = (seq: TrendVerdict[], start: PublishedVerdict | null = null): PublishedVerdict[] => {
    const out: PublishedVerdict[] = [];
    let prev = start;
    seq.forEach((v, i) => {
      prev = advancePublished(prev, v, dayAt(i));
      out.push(prev);
    });
    return out;
  };

  it("the first verdict publishes immediately", () => {
    expect(advancePublished(null, "baja", dayAt(0))).toEqual({ verdict: "baja", since: dayAt(0), pending: null });
  });

  it("a change waits for 3 consecutive runs", () => {
    expect(TREND_HYSTERESIS_RUNS).toBe(3);
    const out = run(["sube", "sube", "baja", "baja", "baja"]);
    expect(out[3]).toEqual({ verdict: "sube", since: dayAt(0), pending: { verdict: "baja", count: 2 } });
    expect(out[4]).toEqual({ verdict: "baja", since: dayAt(4), pending: null });
  });

  it("interleaving resets the count", () => {
    const out = run(["sube", "baja", "sube", "baja"]);
    expect(out[3]).toEqual({ verdict: "sube", since: dayAt(0), pending: { verdict: "baja", count: 1 } });
    const other = run(["baja", "sube", "baja"], { verdict: "sin-tendencia", since: "2026-09-01", pending: null });
    expect(other[2]).toEqual({ verdict: "sin-tendencia", since: "2026-09-01", pending: { verdict: "baja", count: 1 } });
  });
});

describe("detectRegime", () => {
  it("40 flat days then 40 at +3 %/month: change near day 40, sin-tendencia → sube", () => {
    const rng = mulberry32(2024);
    const perDay = Math.log(1.03) / 30;
    const logs = Array.from({ length: 80 }, (_, i) => Math.log(30_000) + 0.002 * gaussian(rng) + (i >= 40 ? (i - 40) * perDay : 0));
    const change = detectRegime(series(logs, 40), "market");
    expect(change).not.toBeNull();
    const idx = Math.round((Date.parse(change!.d) - BASE) / 86_400_000);
    expect(Math.abs(idx - 40)).toBeLessThanOrEqual(5);
    expect(change!.verdictBefore).toBe("sin-tendencia");
    expect(change!.verdictAfter).toBe("sube");
    expect(change!.rateAfter).toBeGreaterThan(0.02);
    expect(Math.abs(change!.rateBefore)).toBeLessThan(0.01);
  });

  it("a straight line has no regime change", () => {
    expect(detectRegime(series(noisyTrend(5, 90, 0.02, 0.002), 40), "market")).toBeNull();
  });

  it("too short a series has none", () => {
    expect(detectRegime(series(noisyTrend(6, 20, 0.02, 0.002), 40), "market")).toBeNull();
    expect(detectRegime([], "fx")).toBeNull();
  });

  it("fx: a drift that starts after half a year is found on the returns", () => {
    const rng = mulberry32(77);
    const pts: DayValue[] = [];
    let lvl = Math.log(40);
    for (let i = 0; i < 300; i += 1) {
      lvl += 0.001 * gaussian(rng) + (i >= 150 ? Math.log(1.06) / 30 : 0);
      pts.push({ d: dayAt(i), v: Math.exp(lvl), n: 1 });
    }
    const change = detectRegime(pts, "fx");
    expect(change).not.toBeNull();
    const idx = Math.round((Date.parse(change!.d) - BASE) / 86_400_000);
    expect(Math.abs(idx - 150)).toBeLessThanOrEqual(10);
    expect(change!.verdictBefore).toBe("sin-tendencia");
    expect(change!.verdictAfter).toBe("sube");
  });
});
