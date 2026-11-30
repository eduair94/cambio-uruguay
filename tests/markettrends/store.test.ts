import { describe, expect, it } from "vitest";
import { reportUpsertOperation, staleTrendFilter, trendWriteOperation, MARKET_TRENDS_COLLECTION, MARKET_TREND_REPORTS_COLLECTION, MARKET_TREND_METAS_COLLECTION } from "../../classes/markettrends/store";
import type { MarketTrendReport } from "../../classes/markettrends/types";

const report: MarketTrendReport = {
  key: "2026-11",
  month: "2026-11",
  dataAsOf: "2026-11-30",
  generatedAt: "2026-12-01T13:33:00.000Z",
  headlines: [],
  counts: {
    alquiler: { sube: 0, baja: 0, sinTendencia: 0, eligible: 0 },
    venta: { sube: 0, baja: 0, sinTendencia: 0, eligible: 0 },
    autos: { sube: 0, baja: 0, sinTendencia: 0, eligible: 0 },
    fx: { sube: 0, baja: 0, sinTendencia: 0, eligible: 0 },
  },
};

describe("store operations", () => {
  it("collection names", () => {
    expect(MARKET_TRENDS_COLLECTION).toBe("markettrends");
    expect(MARKET_TREND_REPORTS_COLLECTION).toBe("markettrendreports");
    expect(MARKET_TREND_METAS_COLLECTION).toBe("markettrendmetas");
  });

  it("a monthly report is only ever inserted, never rewritten [RF 3]", () => {
    const op = reportUpsertOperation(report);
    expect(op).toEqual({ filter: { key: "2026-11" }, update: { $setOnInsert: report }, options: { upsert: true } });
    expect(Object.keys(op.update)).toEqual(["$setOnInsert"]);
  });

  it("stale documents: not rewritten in the 7 days before the run", () => {
    expect(staleTrendFilter("2026-12-10")).toEqual({ updatedAt: { $lt: "2026-12-03" } });
  });

  it("a trend document is replaced whole by key", () => {
    const doc = { key: "fx|USD" } as Parameters<typeof trendWriteOperation>[0];
    expect(trendWriteOperation(doc)).toEqual({ replaceOne: { filter: { key: "fx|USD" }, replacement: doc, upsert: true } });
  });
});
