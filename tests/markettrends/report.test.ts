import { describe, expect, it } from "vitest";
import { buildMonthlyReport, EMPTY_MONTH_HEADLINE, headlineText, monthEnd } from "../../classes/markettrends/report";
import { TREND_REPORT_MIN_N } from "../../classes/markettrends/types";
import type { MarketTrendDoc, TrendLink, TrendVerdict, TrendVertical } from "../../classes/markettrends/types";

function trendDoc(o: {
  key: string;
  label: string;
  vertical: TrendVertical;
  verdict: TrendVerdict;
  rate: number;
  n: number;
  days?: number;
  eligible?: boolean;
  link?: TrendLink;
  fx?: MarketTrendDoc["fx"];
  dataAsOf?: string;
}): MarketTrendDoc {
  const days = o.days ?? 60;
  return {
    key: o.key,
    vertical: o.vertical,
    label: o.label,
    labels: null,
    dims: null,
    currency: o.vertical === "fx" ? o.key.slice(3) : "UYU",
    link: o.link ?? { kind: "evolucion", vertical: "alquiler" },
    basis: "median",
    updatedAt: "2026-11-30",
    dataAsOf: o.dataAsOf ?? "2026-11-30",
    latest: { v: 100, n: o.n },
    windows: {
      [String(days)]: {
        days,
        points: days,
        verdict: o.verdict,
        ratePerMonth: o.rate,
        p: 0.001,
        q: 0.01,
        method: o.vertical === "fx" ? "drift-nw" : "mk-ar1",
        eligible: o.eligible ?? true,
      },
    },
    primaryWindow: days,
    regime: null,
    published: { verdict: o.verdict, since: "2026-11-30", pending: null },
    history: [],
    ...(o.fx ? { fx: o.fx } : {}),
  };
}

describe("monthEnd", () => {
  it("last calendar day of the month", () => {
    expect(monthEnd("2026-11")).toBe("2026-11-30");
    expect(monthEnd("2026-12")).toBe("2026-12-31");
    expect(monthEnd("2028-02")).toBe("2028-02-29");
  });
});

describe("buildMonthlyReport", () => {
  it("a month with no clear move still publishes one headline saying so", () => {
    const docs = [trendDoc({ key: "a", label: "Alquileres", vertical: "alquiler", verdict: "sin-tendencia", rate: 0.001, n: 500 })];
    const r = buildMonthlyReport("2026-11", docs, "2026-12-01T13:33:00.000Z");
    expect(r.key).toBe("2026-11");
    expect(r.month).toBe("2026-11");
    expect(r.generatedAt).toBe("2026-12-01T13:33:00.000Z");
    expect(r.headlines).toHaveLength(1);
    expect(r.headlines[0]!.text).toBe("Ningún mercado se movió de forma clara este mes");
    expect(EMPTY_MONTH_HEADLINE).toBe("Ningún mercado se movió de forma clara este mes");
    expect(r.headlines[0]).toMatchObject({ vertical: null, seriesKey: null, link: null, n: 0 });
    expect(r.counts.alquiler).toEqual({ sube: 0, baja: 0, sinTendencia: 1, eligible: 1 });
    expect(r.counts.fx).toEqual({ sube: 0, baja: 0, sinTendencia: 0, eligible: 0 });
  });

  it("at most 8 headlines, ordered by the listings behind each, with the exact template", () => {
    const docs = Array.from({ length: 10 }, (_, i) =>
      trendDoc({
        key: `k${i}`,
        label: i === 9 ? "Alquileres de 2 dormitorios en Pocitos" : `Serie ${i}`,
        vertical: "alquiler",
        verdict: i % 2 ? "sube" : "baja",
        rate: 0.009,
        n: 100 + i * 10,
        link: { kind: "barrio", department: "Montevideo", neighborhood: "Pocitos" },
      }),
    );
    docs.push(trendDoc({ key: "x", label: "Ineligible", vertical: "venta", verdict: "sube", rate: 0.02, n: 10_000, eligible: false }));
    const r = buildMonthlyReport("2026-11", docs, "2026-12-01T00:00:00.000Z");
    expect(r.headlines).toHaveLength(8);
    expect(r.headlines.map((h) => h.n)).toEqual([190, 180, 170, 160, 150, 140, 130, 120]);
    expect(r.headlines[0]).toEqual({
      text: "Alquileres de 2 dormitorios en Pocitos: subieron 1,8 % en 60 días",
      vertical: "alquiler",
      seriesKey: "k9",
      n: 190,
      ratePerMonth: 0.009,
      windowDays: 60,
      link: { kind: "barrio", department: "Montevideo", neighborhood: "Pocitos" },
    });
    expect(r.headlines[1]!.text).toBe("Serie 8: bajaron 1,8 % en 60 días");
    expect(r.counts.alquiler).toEqual({ sube: 5, baja: 5, sinTendencia: 0, eligible: 10 });
    expect(r.counts.venta.eligible).toBe(0);
  });

  it("FX: verb in singular, and the 1-year percentile only at the extremes", () => {
    const usd = trendDoc({
      key: "fx|USD",
      label: "Dólar",
      vertical: "fx",
      verdict: "sube",
      rate: 0.01,
      n: 1,
      days: 90,
      fx: { percentile1y: 95, min1y: 38, max1y: 42 },
      link: { kind: "cotizacion", code: "USD" },
    });
    const ars = trendDoc({
      key: "fx|ARS",
      label: "Peso argentino",
      vertical: "fx",
      verdict: "baja",
      rate: -0.02,
      n: 1,
      days: 90,
      fx: { percentile1y: 50, min1y: 0.03, max1y: 0.05 },
      link: { kind: "cotizacion", code: "ARS" },
    });
    const eur = trendDoc({
      key: "fx|EUR",
      label: "Euro",
      vertical: "fx",
      verdict: "baja",
      rate: -0.005,
      n: 1,
      days: 90,
      fx: { percentile1y: 8, min1y: 44, max1y: 48 },
      link: { kind: "cotizacion", code: "EUR" },
    });
    const r = buildMonthlyReport("2026-11", [usd, ars, eur], "2026-12-01T00:00:00.000Z");
    const texts = r.headlines.map((h) => h.text);
    expect(texts).toContain("El dólar subió 3,0 % en 90 días y está en el 5 % más alto del último año");
    expect(texts).toContain("El peso argentino bajó 6,0 % en 90 días");
    // Only the two biggest FX moves make the report (ARS 6 %, USD 3 %); the euro's text still reads so.
    expect(texts).toHaveLength(2);
    expect(headlineText(eur)).toBe("El euro bajó 1,5 % en 90 días y está en el 8 % más bajo del último año");
    expect(r.counts.fx).toEqual({ sube: 1, baja: 2, sinTendencia: 0, eligible: 3 });
  });

  it("FX headlines (no listings behind them) go before the markets", () => {
    const market = trendDoc({ key: "m", label: "Autos usados", vertical: "autos", verdict: "baja", rate: -0.01, n: 5000 });
    const usd = trendDoc({ key: "fx|USD", label: "Dólar", vertical: "fx", verdict: "sube", rate: 0.01, n: 1, days: 90, fx: { percentile1y: 50, min1y: 1, max1y: 2 } });
    const r = buildMonthlyReport("2026-11", [market, usd], "2026-12-01T00:00:00.000Z");
    expect(r.headlines.map((h) => h.seriesKey)).toEqual(["fx|USD", "m"]);
    expect(r.headlines[1]!.text).toBe("Autos usados: bajaron 2,0 % en 60 días");
  });

  it("at most 2 FX headlines: the markets keep the rest of the report", () => {
    const fx = ["USD", "EUR", "BRL", "ARS"].map((code, i) =>
      trendDoc({ key: `fx|${code}`, label: code, vertical: "fx", verdict: "sube", rate: 0.01 * (i + 1), n: 1, days: 90 }),
    );
    const markets = Array.from({ length: 8 }, (_, i) => trendDoc({ key: `m${i}`, label: `M${i}`, vertical: "autos", verdict: "baja", rate: -0.01, n: 100 + i }));
    const r = buildMonthlyReport("2026-11", [...fx, ...markets], "2026-12-01T00:00:00.000Z");
    expect(r.headlines).toHaveLength(8);
    expect(r.headlines.slice(0, 2).map((h) => h.seriesKey)).toEqual(["fx|ARS", "fx|BRL"]);
    expect(r.headlines.slice(2).every((h) => h.vertical === "autos")).toBe(true);
    expect(r.counts.fx.sube).toBe(4);
  });

  it("dataAsOf is the newest data day behind the report", () => {
    const docs = [
      trendDoc({ key: "a", label: "A", vertical: "autos", verdict: "sube", rate: 0.01, n: 50, dataAsOf: "2026-11-29" }),
      trendDoc({ key: "b", label: "B", vertical: "autos", verdict: "sube", rate: 0.01, n: 40, dataAsOf: "2026-11-30" }),
    ];
    expect(buildMonthlyReport("2026-11", docs, "2026-12-01T00:00:00.000Z").dataAsOf).toBe("2026-11-30");
  });

  describe("headline guards", () => {
    const at = (key: string, verdict: TrendVerdict) => new Map<string, TrendVerdict>([[key, verdict]]);
    const up = trendDoc({ key: "a", label: "A", vertical: "autos", verdict: "baja", rate: -0.02, n: 500 });
    const usd = trendDoc({ key: "fx|USD", label: "Dólar", vertical: "fx", verdict: "sube", rate: 0.01, n: 1, days: 90 });

    it("(a) the verdict must be the same as of monthEnd−1 and monthEnd−2", () => {
      const ok = buildMonthlyReport("2026-11", [up, usd], "g", { confirmations: [at("a", "baja"), new Map([["a", "baja"], ["fx|USD", "sube"]])] });
      // fx|USD missing from the first confirmation: no headline; "a" confirmed twice.
      expect(ok.headlines.map((h) => h.seriesKey)).toEqual(["a"]);
      const flip = buildMonthlyReport("2026-11", [up], "g", { confirmations: [at("a", "baja"), at("a", "sin-tendencia")] });
      expect(flip.headlines[0]!.text).toBe(EMPTY_MONTH_HEADLINE);
      // Counts are the month-end photo, guards or not.
      expect(flip.counts.autos).toEqual({ sube: 0, baja: 1, sinTendencia: 0, eligible: 1 });
    });

    it("(b) a market headline needs a median of 100 listings a day in its window; FX does not", () => {
      expect(TREND_REPORT_MIN_N).toBe(100);
      const medianN = new Map([["a", 99]]);
      const r = buildMonthlyReport("2026-11", [up, usd], "g", { medianN });
      expect(r.headlines.map((h) => h.seriesKey)).toEqual(["fx|USD"]);
      const r2 = buildMonthlyReport("2026-11", [up], "g", { medianN: new Map([["a", 100]]) });
      expect(r2.headlines.map((h) => h.seriesKey)).toEqual(["a"]);
    });

    it("(c) a parent and its child with listings within 5 %: only the parent, wherever it ranks", () => {
      const parent = trendDoc({ key: "p", label: "Viviendas de 2 dormitorios en venta en Tres Cruces", vertical: "venta", verdict: "sube", rate: 0.017, n: 198 });
      const child = trendDoc({ key: "c", label: "Apartamentos de 2 dormitorios en venta en Tres Cruces", vertical: "venta", verdict: "sube", rate: 0.017, n: 207 });
      const other = trendDoc({ key: "o", label: "Otro", vertical: "venta", verdict: "sube", rate: 0.017, n: 150 });
      const isChildOf = (c: string, p: string) => c === "c" && p === "p";
      const r = buildMonthlyReport("2026-11", [child, other, parent], "g", { isChildOf });
      expect(r.headlines.map((h) => h.seriesKey)).toEqual(["p", "o"]);
      // Listings more than 5 % apart: both stay (they say different things).
      const big = trendDoc({ key: "p", label: "P", vertical: "venta", verdict: "sube", rate: 0.017, n: 400 });
      expect(buildMonthlyReport("2026-11", [big, child], "g", { isChildOf }).headlines.map((h) => h.seriesKey)).toEqual(["p", "c"]);
    });
  });
});
