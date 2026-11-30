import { describe, expect, it } from "vitest";
import { buildTrends, trendLabel } from "../../classes/markettrends/build";
import type { DayValue, MarketTrendDoc } from "../../classes/markettrends/types";
import type { MarketSeriesDoc } from "../../classes/marketseries/types";
import { addDays, AS_OF, carDoc, deepFinite, housingDoc } from "./fixtures";
import { gaussian, mulberry32 } from "./rng";

const POCITOS = { department: "Montevideo", neighborhood: "Pocitos" };

/** ~3 % a month up, 0,3 % daily noise. */
function rising(seed: number) {
  const rng = mulberry32(seed);
  return (i: number) => ({ med: 30000 * Math.exp((0.03 / 30) * i) * (1 + 0.003 * gaussian(rng)), n: 60 });
}
function noisyFlat(seed: number) {
  const rng = mulberry32(seed);
  return (_i: number) => ({ med: 30000 * (1 + 0.003 * gaussian(rng)), n: 60 });
}

function run(marketDocs: MarketSeriesDoc[], o: { previous?: Map<string, MarketTrendDoc>; asOf?: string; fx?: Record<string, DayValue[]> } = {}) {
  return buildTrends({ marketDocs, fx: o.fx ?? {}, previous: o.previous ?? new Map(), asOf: o.asOf ?? AS_OF });
}
const byKey = (docs: MarketTrendDoc[]) => new Map(docs.map((d) => [d.key, d]));

describe("buildTrends: market cohorts", () => {
  const up = housingDoc("alquiler", "UYU", "apartamento", "2", "b:montevideo:pocitos", rising(1), { labels: POCITOS });
  const flat = housingDoc("alquiler", "UYU", "apartamento", "1", "b:montevideo:pocitos", noisyFlat(2), { labels: POCITOS });
  const ties = housingDoc("alquiler", "UYU", "casa", "3", "b:montevideo:pocitos", () => ({ med: 50000, n: 45 }), { labels: POCITOS });

  it("a rising fine cohort reads sube on its longest eligible window; 90 days needs 90 days of series", () => {
    const { docs } = run([up, flat, ties]);
    const d = byKey(docs).get(up.key)!;
    expect(Object.keys(d.windows).sort()).toEqual(["30", "60"]);
    expect(d.primaryWindow).toBe(60);
    expect(d.windows["60"]!.verdict).toBe("sube");
    expect(d.windows["60"]!.method).toBe("mk-ar1");
    expect(d.published).toEqual({ verdict: "sube", since: AS_OF, pending: null });
    expect(d.history).toEqual([{ d: AS_OF, verdict: "sube" }]);
    expect(d.link).toEqual({ kind: "barrio", department: "Montevideo", neighborhood: "Pocitos" });
    expect(d.label).toBe("Alquileres de apartamentos de 2 dormitorios en Pocitos");
    expect(d.basis).toBe("median");
    expect(d.latest.n).toBe(60);
    expect(d.dataAsOf).toBe(AS_OF);
    expect(d.updatedAt).toBe(AS_OF);
    expect(d.vertical).toBe("alquiler");
    expect(d.currency).toBe("UYU");
  });

  it("all-ties series reads sin-tendencia and stores no NaN [RF 5]", () => {
    const { docs, summary } = run([up, flat, ties]);
    const d = byKey(docs).get(ties.key)!;
    expect(d.windows["60"]!.verdict).toBe("sin-tendencia");
    expect(d.published!.verdict).toBe("sin-tendencia");
    expect(deepFinite(docs)).toBe(true);
    expect(deepFinite(summary)).toBe(true);
  });

  it("days without a median are skipped by the gate, never filled [RF 1]", () => {
    const gappy = housingDoc("alquiler", "UYU", "apartamento", "3", "b:montevideo:pocitos", (i) => ({ med: i % 2 ? null : 30000 * (1 + i / 100), n: 60 }), {
      labels: POCITOS,
    });
    const d = byKey(run([gappy]).docs).get(gappy.key)!;
    for (const w of Object.values(d.windows)) {
      expect(w.eligible).toBe(false);
      expect(w.reason).toBe("sample");
      expect(w.verdict).toBe("sin-tendencia");
    }
  });

  it("the 90-day window appears once the series spans 90 days", () => {
    const long = housingDoc("venta", "USD", "apartamento", "2", "d:montevideo", rising(3), { length: 100, start: addDays(AS_OF, -99) });
    const d = byKey(run([long]).docs).get(long.key)!;
    expect(Object.keys(d.windows).sort((a, b) => Number(a) - Number(b))).toEqual(["30", "60", "90"]);
    expect(d.primaryWindow).toBe(90);
    expect(d.link).toEqual({ kind: "evolucion", vertical: "venta" });
  });

  it("a cohort younger than 30 days gets no document", () => {
    const young = housingDoc("alquiler", "UYU", "casa", "2", "uy", () => ({ med: 1, n: 50 }), { length: 20, start: addDays(AS_OF, -19) });
    expect(run([young]).docs).toHaveLength(0);
  });

  it("absurd input never stores Infinity or NaN (rate overflow)", () => {
    const wild = housingDoc("alquiler", "UYU", "casa", "1", "uy", (i) => ({ med: i < 42 ? 1 : Math.exp(24 * (i - 42)), n: 40 }));
    const out = run([wild]);
    expect(deepFinite(out.docs)).toBe(true);
    expect(deepFinite(out.summary)).toBe(true);
  });
});

describe("buildTrends: aggregate cohorts (mix-adjusted, with the coverage guard)", () => {
  // Two children with flat prices; the expensive one grows in listings, so a RAW median of the
  // parent rises only because of composition.
  const cheap = housingDoc("alquiler", "UYU", "apartamento", "1", "d:montevideo", () => ({ med: 20000, n: 40 }));
  const dearN = (i: number) => 40 + i * 2;
  const dear = housingDoc("alquiler", "UYU", "apartamento", "3", "d:montevideo", (i) => ({ med: 40000, n: dearN(i) }));
  // The parent's own median: rising (here with noise, as a real median would be).
  const parent = (scale: number) => {
    const ownMed = rising(5);
    return housingDoc("alquiler", "UYU", "apartamento", "any", "d:montevideo", (i) => ({ med: ownMed(i).med, n: Math.round((40 + dearN(i)) * scale) }), {
      labels: { department: "Montevideo" },
    });
  };

  it("children covering the parent: the composition shift is not a trend", () => {
    const p = parent(1);
    const d = byKey(run([p, cheap, dear]).docs).get(p.key)!;
    expect(d.basis).toBe("mix-adjusted");
    expect(d.windows["60"]!.verdict).toBe("sin-tendencia");
    expect(d.label).toBe("Alquileres de apartamentos en Montevideo");
    expect(d.link).toEqual({ kind: "evolucion", vertical: "alquiler" });
  });

  it("children holding < 70 % of the parent's listings on the base day: the parent's own median", () => {
    const p = parent(3);
    const d = byKey(run([p, cheap, dear]).docs).get(p.key)!;
    expect(d.basis).toBe("median");
    expect(d.windows["60"]!.verdict).toBe("sube");
  });
});

describe("buildTrends: hysteresis across runs", () => {
  const up = housingDoc("alquiler", "UYU", "apartamento", "2", "b:montevideo:pocitos", rising(1), { labels: POCITOS });

  it("same input, previous = first output → published.since unchanged", () => {
    const first = run([up]);
    const second = run([up], { previous: byKey(first.docs), asOf: addDays(AS_OF, 1) });
    const a = byKey(first.docs).get(up.key)!;
    const b = byKey(second.docs).get(up.key)!;
    expect(b.published!.since).toBe(a.published!.since);
    expect(b.published!.verdict).toBe("sube");
    expect(b.history.map((h) => h.d)).toEqual([AS_OF, addDays(AS_OF, 1)]);
  });

  it("a different verdict waits; a same-day re-run does not count twice", () => {
    const first = byKey(run([up]).docs).get(up.key)!;
    const prev: MarketTrendDoc = {
      ...first,
      updatedAt: addDays(AS_OF, -1),
      published: { verdict: "baja", since: "2026-11-01", pending: null },
      history: [{ d: addDays(AS_OF, -1), verdict: "baja" }],
    };
    const r1 = byKey(run([up], { previous: new Map([[up.key, prev]]) }).docs).get(up.key)!;
    expect(r1.published).toEqual({ verdict: "baja", since: "2026-11-01", pending: { verdict: "sube", count: 1 } });
    const r2 = byKey(run([up], { previous: new Map([[up.key, r1]]) }).docs).get(up.key)!;
    expect(r2.published).toEqual(r1.published);
    expect(r2.history).toEqual([
      { d: addDays(AS_OF, -1), verdict: "baja" },
      { d: AS_OF, verdict: "sube" },
    ]);
  });

  it("a run for an older day than the stored document keeps it untouched and reports it as kept", () => {
    const first = byKey(run([up]).docs).get(up.key)!;
    const newer: MarketTrendDoc = {
      ...first,
      updatedAt: addDays(AS_OF, 2),
      published: { verdict: "baja", since: "2026-11-01", pending: { verdict: "sube", count: 2 } },
      history: [
        { d: addDays(AS_OF, 1), verdict: "sube" },
        { d: addDays(AS_OF, 2), verdict: "sube" },
      ],
    };
    const out = run([up], { previous: new Map([[up.key, newer]]) });
    expect(out.kept).toEqual([up.key]);
    expect(byKey(out.docs).get(up.key)).toBe(newer);
    expect(run([up]).kept).toEqual([]);
  });

  it("history keeps the last 120 runs", () => {
    const first = byKey(run([up]).docs).get(up.key)!;
    const history = Array.from({ length: 130 }, (_, i) => ({ d: addDays(AS_OF, -130 + i), verdict: "sube" as const }));
    const prev = { ...first, updatedAt: addDays(AS_OF, -1), history };
    const d = byKey(run([up], { previous: new Map([[up.key, prev]]) }).docs).get(up.key)!;
    expect(d.history).toHaveLength(120);
    expect(d.history[119]).toEqual({ d: AS_OF, verdict: "sube" });
  });
});

describe("buildTrends: FX", () => {
  function fxSeries(days: number, daily: number): DayValue[] {
    const out: DayValue[] = [];
    for (let i = 0; i < days; i += 1) {
      const d = addDays(AS_OF, i - days + 1);
      const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
      if (dow === 0 || dow === 6) continue;
      out.push({ d, v: 40 * Math.exp(daily * i), n: 1 });
    }
    return out;
  }

  it("one document per currency with its percentile in the last year", () => {
    const usd = fxSeries(400, 0.0005);
    const { docs, summary } = run([], { fx: { USD: usd, BRL: fxSeries(120, 0) } });
    const d = byKey(docs).get("fx|USD")!;
    expect(d.vertical).toBe("fx");
    expect(d.label).toBe("Dólar");
    expect(d.currency).toBe("USD");
    expect(d.link).toEqual({ kind: "cotizacion", code: "USD" });
    expect(d.primaryWindow).toBe(90);
    expect(Object.keys(d.windows).sort((a, b) => Number(a) - Number(b))).toEqual(["30", "90", "365"]);
    expect(d.windows["90"]!.method).toBe("drift-nw");
    expect(d.fx!.percentile1y).toBe(100);
    expect(d.fx!.max1y).toBeCloseTo(usd[usd.length - 1]!.v, 10);
    expect(d.labels).toBeNull();
    expect(d.dims).toBeNull();
    expect(d.latest.n).toBe(1);

    const brl = byKey(docs).get("fx|BRL")!;
    expect(brl.label).toBe("Real");
    expect(Object.keys(brl.windows).sort((a, b) => Number(a) - Number(b))).toEqual(["30", "90"]);
    // 120 days of quotes are not "the last year": no percentile.
    expect(brl.fx).toBeUndefined();
    expect(summary.fx.map((r) => r.key).sort()).toEqual(["fx|BRL", "fx|USD"]);
  });

  it("the year percentile needs the series to start 330 days back", () => {
    const at330 = fxSeries(331, 0.0002);
    const at329 = at330.filter((p) => p.d > addDays(AS_OF, -330));
    // fxSeries skips weekends; make sure the first quote of at330 is exactly 330 days back.
    const first = addDays(AS_OF, -330);
    const withFirst = [{ d: first, v: 39, n: 1 }, ...at330.filter((p) => p.d > first)];
    expect(byKey(run([], { fx: { USD: withFirst } }).docs).get("fx|USD")!.fx).toBeDefined();
    expect(byKey(run([], { fx: { USD: at329 } }).docs).get("fx|USD")!.fx).toBeUndefined();
  });

  it("quotes that all predate the last year: no percentile and no crash", () => {
    const old = fxSeries(800, 0).filter((p) => p.d < addDays(AS_OF, -400));
    expect(() => run([], { fx: { USD: old } })).not.toThrow();
    const d = byKey(run([], { fx: { USD: old } }).docs).get("fx|USD");
    if (d) expect(d.fx).toBeUndefined();
  });
});

describe("buildTrends: summary", () => {
  it("counts per market and the movers by listings", () => {
    const ups = Array.from({ length: 12 }, (_, i) => {
      const fn = rising(10 + i);
      return housingDoc("alquiler", "UYU", "apartamento", "2", `b:montevideo:barrio-${i}`, (k) => ({ ...fn(k), n: 40 + i }), {
        labels: { department: "Montevideo", neighborhood: `Barrio ${i}` },
      });
    });
    const car = carDoc("m:toyota-hilux|y:2018", noisyFlat(99), { brand: "Toyota", model: "Hilux" });
    const { summary } = buildTrends({ marketDocs: [...ups, car], fx: {}, previous: new Map(), asOf: AS_OF, generatedAt: "2026-11-28T13:33:00.000Z" });
    expect(summary.key).toBe("summary");
    expect(summary.generatedAt).toBe("2026-11-28T13:33:00.000Z");
    expect(summary.dataAsOf).toBe(AS_OF);
    expect(summary.latestReport).toBeNull();
    expect(summary.markets.alquiler).toEqual({ sube: 12, baja: 0, sinTendencia: 0, eligible: 12 });
    expect(summary.markets.autos.eligible).toBe(1);
    expect(summary.movers.up).toHaveLength(10);
    expect(summary.movers.up.map((r) => r.n)).toEqual([51, 50, 49, 48, 47, 46, 45, 44, 43, 42]);
    expect(summary.movers.up[0]).toMatchObject({ vertical: "alquiler", verdict: "sube", windowDays: 60, label: "Alquileres de apartamentos de 2 dormitorios en Barrio 11" });
    expect(summary.movers.down).toEqual([]);
  });

  it("the movers are capped per market, so the rentals never crowd out venta and autos", () => {
    const rentals = Array.from({ length: 12 }, (_, i) => {
      const fn = rising(10 + i);
      return housingDoc("alquiler", "UYU", "apartamento", "2", `b:montevideo:barrio-${i}`, (k) => ({ ...fn(k), n: 400 + i }), {
        labels: { department: "Montevideo", neighborhood: `Barrio ${i}` },
      });
    });
    const sales = Array.from({ length: 3 }, (_, i) => {
      const fn = rising(40 + i);
      return housingDoc("venta", "USD", "apartamento", "2", `b:montevideo:venta-${i}`, (k) => ({ ...fn(k), n: 40 + i }), {
        labels: { department: "Montevideo", neighborhood: `Venta ${i}` },
      });
    });
    const { summary } = run([...rentals, ...sales]);
    const of = (v: string) => summary.movers.up.filter((r) => r.vertical === v);
    expect(of("alquiler")).toHaveLength(10);
    expect(of("venta")).toHaveLength(3);
    expect(of("venta").map((r) => r.n)).toEqual([42, 41, 40]);
  });

  it("a venta series of a barrio links to the venta evolution page, never to the rental barrio page", () => {
    const sale = housingDoc("venta", "USD", "apartamento", "2", "b:montevideo:pocitos", rising(5), { labels: POCITOS });
    const rent = housingDoc("alquiler", "UYU", "apartamento", "2", "b:montevideo:pocitos", rising(6), { labels: POCITOS });
    const docs = byKey(run([sale, rent]).docs);
    expect(docs.get(sale.key)!.link).toEqual({ kind: "evolucion", vertical: "venta" });
    expect(docs.get(rent.key)!.link).toEqual({ kind: "barrio", department: "Montevideo", neighborhood: "Pocitos" });
  });

  it("a mover needs today's verdict to agree with the published one", () => {
    const up = housingDoc("alquiler", "UYU", "apartamento", "2", "b:montevideo:pocitos", rising(1), { labels: POCITOS });
    const first = byKey(run([up]).docs).get(up.key)!;
    expect(first.windows["60"]!.verdict).toBe("sube");
    // Published "baja" held by the hysteresis while today reads "sube": counted as baja, never a mover.
    const prev: MarketTrendDoc = { ...first, updatedAt: addDays(AS_OF, -1), published: { verdict: "baja", since: "2026-11-01", pending: null } };
    const { summary } = run([up], { previous: new Map([[up.key, prev]]) });
    expect(summary.markets.alquiler).toEqual({ sube: 0, baja: 1, sinTendencia: 0, eligible: 1 });
    expect(summary.movers.up).toEqual([]);
    expect(summary.movers.down).toEqual([]);
  });
});

describe("trendLabel", () => {
  const doc = (type: "todas" | "apartamento" | "casa", beds: "any" | "0" | "1" | "2" | "4plus", token: string, vertical: "alquiler" | "venta" = "alquiler", currency: "UYU" | "USD" = "UYU") =>
    housingDoc(vertical, currency, type, beds, token, () => ({ med: 1, n: 1 }), { length: 1, labels: { department: "Maldonado", neighborhood: "Punta del Este" } });

  it("reads like the headline subject", () => {
    expect(trendLabel(doc("todas", "2", "b:montevideo:pocitos"))).toBe("Alquileres de 2 dormitorios en Punta del Este");
    expect(trendLabel(doc("todas", "any", "uy"))).toBe("Alquileres en Uruguay");
    expect(trendLabel(doc("casa", "0", "d:maldonado"))).toBe("Alquileres de casas monoambiente en Maldonado");
    expect(trendLabel(doc("apartamento", "1", "d:maldonado", "alquiler", "USD"))).toBe("Alquileres de apartamentos de 1 dormitorio en Maldonado (en dólares)");
    expect(trendLabel(doc("todas", "4plus", "b:maldonado:punta-del-este", "venta", "USD"))).toBe(
      "Viviendas de 4 o más dormitorios en venta en Punta del Este, Maldonado",
    );
    expect(trendLabel(doc("apartamento", "any", "uy", "venta", "UYU"))).toBe("Apartamentos en venta en Uruguay (en pesos)");
    // Without a property type the studio is the subject: never "Alquileres monoambiente".
    expect(trendLabel(doc("todas", "0", "d:maldonado"))).toBe("Alquileres de monoambientes en Maldonado");
    expect(trendLabel(doc("todas", "0", "uy", "venta", "USD"))).toBe("Monoambientes en venta en Uruguay");
    expect(trendLabel(doc("apartamento", "0", "uy", "venta", "USD"))).toBe("Apartamentos monoambiente en venta en Uruguay");
    expect(trendLabel(doc("apartamento", "0", "uy"))).toBe("Alquileres de apartamentos monoambiente en Uruguay");
    expect(trendLabel(carDoc("all", () => ({ med: 1, n: 1 })))).toBe("Autos usados");
    expect(trendLabel(carDoc("m:toyota-hilux|y:2018", () => ({ med: 1, n: 1 }), { brand: "Toyota", model: "Hilux" }))).toBe("Toyota Hilux 2018 usados");
  });
});
