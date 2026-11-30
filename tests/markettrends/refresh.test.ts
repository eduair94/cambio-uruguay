import { describe, expect, it } from "vitest";
import {
  buildReportFor,
  montevideoDay,
  previousMonth,
  refreshMarketTrends,
  reportMonthToBuild,
  seriesWithVerdict,
  trendThinRun,
  truncateAt,
  type TrendRefreshDeps,
} from "../../classes/markettrends/refresh";
import { buildTrends } from "../../classes/markettrends/build";
import type { MarketTrendDoc, MarketTrendReport, MarketTrendSummary, TrendCounts } from "../../classes/markettrends/types";
import type { MarketSeriesDoc } from "../../classes/marketseries/types";
import { housingDoc } from "./fixtures";
import { gaussian, mulberry32 } from "./rng";

const counts = (eligible: number): TrendCounts => ({ sube: 0, baja: 0, sinTendencia: eligible, eligible });
function summaryWith(alquiler: number): MarketTrendSummary {
  return {
    key: "summary",
    generatedAt: "2026-12-01",
    dataAsOf: "2026-12-01",
    markets: { alquiler: counts(alquiler), venta: counts(0), autos: counts(0), fx: counts(0) },
    movers: { up: [], down: [] },
    fx: [],
    latestReport: null,
  };
}

/** `count` noisy-flat rental cohorts with n = 60, daily from 2026-09-18 for `length` days. */
function cohorts(count: number, length = 120): MarketSeriesDoc[] {
  return Array.from({ length: count }, (_, i) => {
    const rng = mulberry32(100 + i);
    return housingDoc("alquiler", "UYU", "apartamento", "2", `b:montevideo:barrio-${i}`, () => ({ med: 30000 * (1 + 0.003 * gaussian(rng)), n: 60 }), {
      length,
      labels: { department: "Montevideo", neighborhood: `Barrio ${i}` },
    });
  });
}

function fakeDeps(o: { market: MarketSeriesDoc[]; previousSummary?: MarketTrendSummary | null; latest?: string | null; existing?: string[] }) {
  const calls = { saved: 0, savedDocs: 0, reports: [] as MarketTrendReport[], pruned: 0, indexes: 0, summary: null as MarketTrendSummary | null };
  const existing = new Set(o.existing ?? []);
  const deps: TrendRefreshDeps = {
    loadMarketSeries: async () => o.market,
    loadPreviousTrends: async () => new Map<string, MarketTrendDoc>(),
    loadTrendSummary: async () => o.previousSummary ?? null,
    latestReportMonth: async () => o.latest ?? null,
    reportExists: async (m) => existing.has(m),
    fetchFx: async () => [],
    ensureTrendIndexes: async () => {
      calls.indexes += 1;
    },
    saveTrends: async (docs, summary) => {
      calls.saved += 1;
      calls.savedDocs += docs.length;
      calls.summary = summary;
    },
    saveReportIfAbsent: async (r) => {
      calls.reports.push(r);
      return true;
    },
    pruneStaleTrends: async () => {
      calls.pruned += 1;
      return 0;
    },
  };
  return { deps, calls };
}

describe("helpers", () => {
  it("previous month across a year", () => {
    expect(previousMonth("2026-12")).toBe("2026-11");
    expect(previousMonth("2027-01")).toBe("2026-12");
  });

  it("the day is Montevideo's, not UTC's", () => {
    expect(montevideoDay(new Date("2026-12-01T02:00:00Z"))).toBe("2026-11-30");
    expect(montevideoDay(new Date("2026-12-01T13:33:00Z"))).toBe("2026-12-01");
  });

  it("series with a verdict sum every market", () => {
    const s = summaryWith(7);
    s.markets.fx = counts(4);
    expect(seriesWithVerdict(s)).toBe(11);
    expect(seriesWithVerdict(null)).toBe(0);
  });

  it("truncateAt drops later points and cohorts that did not exist yet", () => {
    const [a] = cohorts(1, 80);
    const late = housingDoc("alquiler", "UYU", "casa", "2", "b:montevideo:x", () => ({ med: 1, n: 1 }), { length: 5, start: "2026-12-05" });
    const out = truncateAt([a!, late], "2026-11-30");
    expect(out).toHaveLength(1);
    expect(out[0]!.points[out[0]!.points.length - 1]!.d).toBe("2026-11-30");
    expect(out[0]!.latest.d).toBe("2026-11-30");
  });
});

describe("thin-run guard", () => {
  it("previous 100 with a verdict, new 50 → skipped", () => {
    expect(trendThinRun(50, 100)).toMatch(/50 series con veredicto contra 100/);
    expect(trendThinRun(60, 100)).toBeNull();
    expect(trendThinRun(0, 19)).toBeNull();
  });

  it("a thin run writes nothing at all", async () => {
    const { deps, calls } = fakeDeps({ market: cohorts(3), previousSummary: summaryWith(100) });
    const r = await refreshMarketTrends({ dryRun: false, now: new Date("2026-12-03T13:33:00Z") }, deps);
    expect(r.skipped).toMatch(/contra 100/);
    expect(r.withVerdict).toBe(3);
    expect(calls).toMatchObject({ saved: 0, pruned: 0, indexes: 0, reports: [] });
  });
});

describe("report scheduling", () => {
  it("2026-12-03 with no report → 2026-11", () => {
    expect(reportMonthToBuild("2026-12-03", null, false)).toBe("2026-11");
  });
  it("2026-12-15 with the report there → none", () => {
    expect(reportMonthToBuild("2026-12-15", "2026-11", true)).toBeNull();
  });
  it("2026-12-15 with no report at all → the first one, 2026-11", () => {
    expect(reportMonthToBuild("2026-12-15", null, false)).toBe("2026-11");
  });
  it("days 1..7 build the previous month once; day 8 no longer does", () => {
    expect(reportMonthToBuild("2027-01-01", "2026-11", false)).toBe("2026-12");
    expect(reportMonthToBuild("2027-01-07", "2026-11", false)).toBe("2026-12");
    expect(reportMonthToBuild("2027-01-02", "2026-12", true)).toBeNull();
    expect(reportMonthToBuild("2027-01-08", "2026-11", false)).toBeNull();
  });
  it("nothing before the first report month", () => {
    expect(reportMonthToBuild("2026-11-03", null, false)).toBeNull();
  });
});

describe("refreshMarketTrends", () => {
  it("dry run: computes and builds the due report, writes nothing", async () => {
    const { deps, calls } = fakeDeps({ market: cohorts(25) });
    const r = await refreshMarketTrends({ dryRun: true, now: new Date("2026-12-03T13:33:00Z") }, deps);
    expect(r.skipped).toBeUndefined();
    expect(r.series).toBe(25);
    expect(r.withVerdict).toBe(25);
    expect(r.reportBuilt).toBe("2026-11");
    expect(r.report!.dataAsOf).toBe("2026-11-30");
    expect(r.reportWritten).toBeNull();
    expect(calls).toMatchObject({ saved: 0, pruned: 0, indexes: 0, reports: [] });
  });

  it("daily write: report first, the summary points at it, then documents and the prune", async () => {
    const { deps, calls } = fakeDeps({ market: cohorts(25) });
    const r = await refreshMarketTrends({ dryRun: false, now: new Date("2026-12-03T13:33:00Z") }, deps);
    expect(r.reportWritten).toBe("2026-11");
    expect(calls.reports.map((x) => x.key)).toEqual(["2026-11"]);
    expect(calls.saved).toBe(1);
    expect(calls.savedDocs).toBe(25);
    expect(calls.summary!.latestReport).toBe("2026-11");
    expect(calls.pruned).toBe(1);
  });

  it("2026-12-15 with the report there: no report built", async () => {
    const { deps, calls } = fakeDeps({ market: cohorts(25), latest: "2026-11", existing: ["2026-11"] });
    const r = await refreshMarketTrends({ dryRun: false, now: new Date("2026-12-15T13:33:00Z") }, deps);
    expect(r.reportBuilt).toBeNull();
    expect(calls.reports).toEqual([]);
    expect(calls.summary!.latestReport).toBe("2026-11");
  });

  it("a report from too few series is not frozen", async () => {
    const { deps, calls } = fakeDeps({ market: cohorts(5) });
    const r = await refreshMarketTrends({ dryRun: false, now: new Date("2026-12-03T13:33:00Z") }, deps);
    expect(r.reportBuilt).toBe("2026-11");
    expect(r.reportNote).toMatch(/mínimo 20/);
    expect(calls.reports).toEqual([]);
    expect(calls.saved).toBe(1);
  });

  it("--report: only that month's report, never the daily documents; an unfinished month is refused", async () => {
    const { deps, calls } = fakeDeps({ market: cohorts(25) });
    const r = await refreshMarketTrends({ dryRun: false, reportMonth: "2026-11", now: new Date("2026-12-20T13:33:00Z") }, deps);
    expect(r.reportWritten).toBe("2026-11");
    expect(calls.saved).toBe(0);
    await expect(refreshMarketTrends({ dryRun: false, reportMonth: "2026-12", now: new Date("2026-12-20T13:33:00Z") }, deps)).rejects.toThrow(/no terminó/);
    await expect(refreshMarketTrends({ dryRun: true, reportMonth: "2026-13" }, deps)).rejects.toThrow(/inválido/);
  });
});

describe("buildReportFor: headline guards on real builds", () => {
  /** ~3 % a month up, 0,3 % noise, `n` listings a day, `length` days ending 2026-11-30. */
  function rising(token: string, type: "todas" | "apartamento", n: number, length: number, seed: number) {
    const rng = mulberry32(seed);
    const start = new Date(Date.parse("2026-11-30T00:00:00Z") - (length - 1) * 86_400_000).toISOString().slice(0, 10);
    return housingDoc("venta", "USD", type, "2", token, (i) => ({ med: 100000 * Math.exp((0.03 / 30) * i) * (1 + 0.003 * gaussian(rng)), n }), {
      length,
      start,
      labels: { department: "Montevideo", neighborhood: token },
    });
  }
  const big = rising("b:montevideo:pocitos", "apartamento", 300, 73, 1);
  const small = rising("b:montevideo:neptunia", "apartamento", 60, 73, 2);
  const parent = rising("b:montevideo:tres-cruces", "todas", 150, 73, 3);
  const child = { ...rising("b:montevideo:tres-cruces", "apartamento", 146, 73, 3) };
  const young = rising("b:montevideo:centro", "apartamento", 400, 30, 4);
  const docs = [big, small, parent, child, young];

  it("each excluded series does read sube at month end (so the guard is what removes it)", () => {
    const { docs: out } = buildTrends({ marketDocs: docs, fx: {}, previous: new Map(), asOf: "2026-11-30" });
    const verdict = (k: string) => {
      const d = out.find((x) => x.key === k)!;
      return d.windows[String(d.primaryWindow)]!.verdict;
    };
    for (const d of docs) expect(verdict(d.key), d.key).toBe("sube");
  });

  it("only confirmed, ≥ 100 a day, non-duplicate series make headlines", () => {
    const { report } = buildReportFor("2026-11", docs, {}, "g");
    // big: kept. small: n 60 (b). child: duplicate of parent (c). young: no 30-day window the day before (a).
    expect(report.headlines.map((h) => h.seriesKey)).toEqual([big.key, parent.key]);
    expect(report.counts.venta.sube).toBe(5);
  });
});
