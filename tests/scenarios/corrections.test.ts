import { describe, expect, it } from "vitest";
import {
  buildCorrection,
  calibration,
  driverChanges,
  evaluate,
  needsCorrection,
  type ForecastForEvaluation,
} from "../../classes/scenarios/corrections";

const forecast: ForecastForEvaluation = {
  date: "2026-12-01",
  anchor: 40,
  horizonDates: ["2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08"],
  mixed: Array.from({ length: 5 }, (_, i) => ({
    day: i + 1,
    p10: 0.98,
    p25: 0.99,
    p50: 1,
    p75: 1.01,
    p90: 1.02,
  })),
  events: [
    { id: "a", title: "COPOM", date: "2026-12-03", probability: 0.6, impactPct: -0.8 },
    { id: "b", title: "FOMC", date: "2026-12-20", probability: 0.5, impactPct: 1 },
  ],
};

describe("evaluate", () => {
  it("compara el último precio hasta el día del plazo contra la banda", () => {
    const series = [
      { date: "2026-12-07", value: 40.2 },
      { date: "2026-12-08", value: 41.2 },
    ];
    const e = evaluate(forecast, 5, series)!;
    expect(e).toMatchObject({ date: "2026-12-08", actual: 41.2, band: "above-p90", expected: 40, p90: 40.8 });
  });

  it("no evalúa sin precio reciente ni fuera del horizonte", () => {
    expect(evaluate(forecast, 5, [{ date: "2026-11-30", value: 40 }])).toBeNull();
    expect(evaluate(forecast, 21, [{ date: "2026-12-08", value: 40 }])).toBeNull();
  });
});

describe("needsCorrection", () => {
  it("fuera del 80 % corrige siempre; fuera del 50 % sólo dos veces seguidas", () => {
    expect(needsCorrection("above-p90", null)).toBe(true);
    expect(needsCorrection("p75-p90", null)).toBe(false);
    expect(needsCorrection("p75-p90", "p25-p75")).toBe(false);
    expect(needsCorrection("p75-p90", "p10-p25")).toBe(true);
    expect(needsCorrection("p25-p75", "above-p90")).toBe(false);
  });
});

describe("driverChanges", () => {
  it("mide cada driver entre las dos fechas y ordena por tamaño", () => {
    const out = driverChanges(
      [
        {
          key: "dxy",
          points: [
            { date: "2026-12-01", value: 100 },
            { date: "2026-12-08", value: 101 },
          ],
        },
        {
          key: "brl",
          points: [
            { date: "2026-11-30", value: 5 },
            { date: "2026-12-05", value: 5.2 },
          ],
        },
        { key: "quieto", points: [{ date: "2026-12-08", value: 1 }] },
      ],
      "2026-12-01",
      "2026-12-08",
    );
    expect(out).toEqual([
      { key: "brl", changePct: 4 },
      { key: "dxy", changePct: 1 },
    ]);
  });
});

describe("buildCorrection", () => {
  it("arma el texto con las cifras y sólo los eventos ya vencidos", () => {
    const e = evaluate(forecast, 5, [{ date: "2026-12-08", value: 41.2 }])!;
    const c = buildCorrection(e, forecast, {
      drivers: [{ key: "dxy", changePct: 1.2 }],
      driverLabels: { dxy: "índice dólar" },
      moves: [{ date: "2026-12-04", pctChange: 1.3, narrative: null }],
      outcomes: { a: "did-not" },
    });
    expect(c.deviationPct).toBe(3);
    expect(c.events.map((x) => x.id)).toEqual(["a"]);
    expect(c.summary).toContain("$ 40,00");
    expect(c.summary).toContain("$ 41,20");
    expect(c.summary).toContain("por encima de la banda del 80 %");
    expect(c.summary).toContain("índice dólar +1,20 %");
    expect(c.summary).toContain("04/12/2026 (+1,30 %)");
    expect(c.summary).toContain("COPOM, no ocurrió");
  });
});

describe("calibration", () => {
  it("cobertura por plazo", () => {
    const rows = [
      { lag: 5, band: "p25-p75" as const },
      { lag: 5, band: "p75-p90" as const },
      { lag: 5, band: "above-p90" as const },
      { lag: 5, band: "p25-p75" as const },
    ];
    expect(calibration(rows)[0]).toEqual({ lag: 5, n: 4, coverage80: 0.75, coverage50: 0.5 });
    expect(calibration(rows)[1]).toEqual({ lag: 21, n: 0, coverage80: null, coverage50: null });
  });
});
