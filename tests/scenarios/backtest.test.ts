import { describe, expect, it } from "vitest";
import { backtestCoverage } from "../../classes/scenarios/backtest";
import { seededRandom } from "../../classes/scenarios/fan";

describe("backtestCoverage", () => {
  it("en un paseo al azar la banda del 80 % cubre cerca del 80 % a cada plazo", () => {
    const random = seededRandom(3);
    const prices = [40];
    for (let i = 0; i < 1100; i++) prices.push(prices[i]! * Math.exp((random() - 0.5) * 0.012));
    const rows = backtestCoverage(prices, { step: 5, paths: 300 });
    expect(rows.map((r) => r.lag)).toEqual([5, 21, 63]);
    for (const row of rows) {
      expect(row.n).toBeGreaterThan(50);
      expect(row.coverage80!).toBeGreaterThan(0.65);
      expect(row.coverage80!).toBeLessThan(0.95);
    }
  });

  it("sin historia suficiente no inventa cobertura", () => {
    expect(backtestCoverage([40, 41, 42])).toEqual([
      { lag: 5, n: 0, coverage80: null, coverage50: null },
      { lag: 21, n: 0, coverage80: null, coverage50: null },
      { lag: 63, n: 0, coverage80: null, coverage50: null },
    ]);
  });
});
