// Veredicto del termómetro (spec §5): sube / baja / sin tendencia clara, por serie y ventana.
//
// QUÉ TEST, Y POR QUÉ (medido el 29/11/2026 con 2.000 series simuladas por celda, sin tendencia:
// nivel fijo × exp(ruido AR(1)) con desvío marginal de 2 % diario; "falso" = p ≤ 0,05 y |ritmo| ≥
// 0,5 % mensual, sin BH; entre paréntesis, la potencia sobre la misma serie + 1 % mensual):
//
//   φ del ruido               0                     0,6                    0,9
//   ventana (días)     30     60     90       30     60     90       30     60     90
//   MK + Hamed-Rao   .08    .08    .03      .25    .21    .19      .45    .39    .34    ← el del diseño
//                   (.15)  (.61)  (.98)    (.21)  (.41)  (.72)    (.33)  (.40)  (.52)
//   TFPW (Yue 2002)  .05    .05    .03      .37    .40    .30      .72    .74    .59
//                   (.11)  (.54)  (.97)    (.30)  (.61)  (.85)    (.48)  (.61)  (.70)
//   bloques de 7 d    –     .03    .01       –     .05    .06       –     .15    .22    ← sin 30 días
//                          (.18)  (.69)           (.12)  (.41)           (.19)  (.35)
//   MK + AR(1) con   .01    .02    .02      .02    .02    .02      .05    .03    .03    ← ELEGIDO
//   φ en su cota    (.04)  (.37)  (.94)    (.02)  (.09)  (.30)    (.04)  (.05)  (.08)    ("mk-ar1")
//
// Ninguno de los tres candidatos del plan cumple ≤ 6 % con φ = 0,9: dentro de 30–90 días las
// medianas diarias de avisos se parecen a un paseo al azar (los mismos avisos siguen ahí al día
// siguiente), y todo test que enchufa la autocorrelación ESTIMADA la subestima (en 30 días un φ de
// 0,9 se estima cerca de 0,7; la misma corrección AR(1) con φ̂ en vez de la cota daba 17 % falsos).
// El elegido usa la cota superior de una cola al 95 % de φ (ver `mannKendallAr1`) y paga con
// potencia; es la respuesta honesta: con φ = 0,9 un mes de datos casi no informa, y el termómetro
// dice "sin tendencia clara" en vez de inventar. Con BH de a 100 series el procedimiento entero da
// ≤ 0,7 % de veredictos falsos (tests/markettrends/false_positive.test.ts).
//
// Cotizaciones: deriva de los rendimientos diarios en log con error de Newey-West, pero con el p de
// la teoría fixed-b (Kiefer-Vogelsang): con la normal el tamaño real era 8–10 % a 30 días; con
// fixed-b, ≤ 5,5 % en paseos al azar de σ = 0,004 diario, con y sin volatilidad agrupada (GARCH).
//
// Cambio de régimen: PELT con costo de RECTA por tramo sobre el log de la mediana (mercado) o de
// MEDIA sobre los rendimientos (cotizaciones) — nunca el costo de media y varianza, que hace de
// cualquier tramo congelado un régimen propio —, penalización 9·ln n / 3·ln n, y cada tramo con su
// veredicto a p ≤ 0,005. Medido: ≤ 4 % de cambios falsos publicados sobre ruido AR(1) hasta φ = 0,9.
//
// Los puntos no finitos o ≤ 0 se descartan antes de cualquier cálculo (y por eso los índices que
// devuelve PELT siempre refieren a los puntos limpios que se le pasan).
import { benjaminiHochberg, driftTest, mannKendallAr1, median, pelt, theilSen } from "./stats";
import {
  TREND_FDR,
  TREND_HYSTERESIS_RUNS,
  TREND_MATERIALITY_PER_MONTH,
  TREND_MIN_COVERAGE,
  TREND_MIN_DAILY_N,
  TREND_MIN_POINTS,
  TREND_PELT_MIN_SIZE,
  TREND_REGIME_ALPHA,
  TREND_REGIME_FX_PENALTY,
  TREND_REGIME_MARKET_PENALTY,
  type DayValue,
  type PublishedVerdict,
  type RegimeChange,
  type TrendVerdict,
  type WindowResult,
} from "./types";

export type TrendKind = "market" | "fx";

const DAY_MS = 86_400_000;
const dayNumber = (d: string): number => Math.round(Date.parse(`${d}T00:00:00Z`) / DAY_MS);

/** Finite, positive points sorted by day; a repeated day keeps the last one. */
function cleanPoints(points: readonly DayValue[]): DayValue[] {
  const byDay = new Map<string, DayValue>();
  for (const p of points) {
    if (Number.isFinite(p.v) && p.v > 0 && Number.isFinite(dayNumber(p.d))) byDay.set(p.d, p);
  }
  return [...byDay.values()].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

const perMonth = (logPerDay: number): number => Math.exp(logPerDay * 30) - 1;

/** Market test on clean points: Mann-Kendall (AR(1) bound) on ln v; Theil-Sen per calendar day. */
function marketTest(pts: readonly DayValue[]): { p: number; rate: number } {
  const y = pts.map((p) => Math.log(p.v));
  const x = pts.map((p) => dayNumber(p.d));
  return { p: mannKendallAr1(y).p, rate: perMonth(theilSen(y, x).slope) };
}

/** Daily log returns between consecutive available days, each divided by its day gap. */
function dailyReturns(pts: readonly DayValue[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < pts.length; i += 1) {
    const gap = dayNumber(pts[i]!.d) - dayNumber(pts[i - 1]!.d);
    r.push(Math.log(pts[i]!.v / pts[i - 1]!.v) / gap);
  }
  return r;
}

function driftOf(returns: readonly number[]): { p: number; rate: number } {
  const d = driftTest(returns);
  return { p: d.pFixedB, rate: perMonth(d.mean) };
}

function verdictAt(t: { p: number; rate: number }, alpha: number): TrendVerdict {
  if (!(t.p <= alpha) || !(Math.abs(t.rate) >= TREND_MATERIALITY_PER_MONTH)) return "sin-tendencia";
  return t.rate > 0 ? "sube" : "baja";
}

/** Points of the last `days` calendar days ending on `asOf` (inclusive), sorted by day. */
export function windowSlice(points: readonly DayValue[], days: number, asOf: string): DayValue[] {
  const end = dayNumber(asOf);
  const start = end - days + 1;
  return points
    .filter((p) => {
      const k = dayNumber(p.d);
      return k >= start && k <= end;
    })
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

/**
 * Test one window (points already sliced to it). Market windows need coverage ≥ 80 % of the days
 * and a median daily n ≥ 30 (`sample`); any window needs ≥ 10 points (`short`). The verdict here is
 * always `sin-tendencia`: it becomes `sube`/`baja` only in `applyFdr`. Ineligible windows carry
 * p = 1 and, when computable, their rate (for display, never for a verdict).
 */
export function evaluateWindow(points: readonly DayValue[], days: number, kind: TrendKind): Omit<WindowResult, "q"> {
  const pts = cleanPoints(points);
  const method = kind === "market" ? "mk-ar1" : "drift-nw";
  const base = { days, points: pts.length, verdict: "sin-tendencia" as const, method } as const;
  const test = (): { p: number; rate: number } => (kind === "market" ? marketTest(pts) : driftOf(dailyReturns(pts)));
  const ineligible = (reason: "sample" | "short"): Omit<WindowResult, "q"> => ({
    ...base,
    ratePerMonth: pts.length >= 2 ? test().rate : 0,
    p: 1,
    eligible: false,
    reason,
  });

  if (kind === "market") {
    const coverage = pts.length / days;
    const medianN = pts.length ? median(pts.map((p) => p.n)) : 0;
    if (coverage < TREND_MIN_COVERAGE || !(medianN >= TREND_MIN_DAILY_N)) return ineligible("sample");
  }
  if (pts.length < TREND_MIN_POINTS) return ineligible("short");
  const t = test();
  return { ...base, ratePerMonth: t.rate, p: t.p, eligible: true };
}

/**
 * Benjamini-Hochberg over the eligible results of one run (one market), then the verdict:
 * `sube`/`baja` iff q ≤ TREND_FDR and |rate| ≥ TREND_MATERIALITY_PER_MONTH. Input order is kept.
 */
export function applyFdr(results: ReadonlyArray<Omit<WindowResult, "q">>): WindowResult[] {
  const eligible = results.map((r, i) => (r.eligible ? i : -1)).filter((i) => i >= 0);
  const q = benjaminiHochberg(eligible.map((i) => results[i]!.p));
  const qByIndex = new Map(eligible.map((i, k) => [i, q[k]!]));
  return results.map((r, i) => {
    const qi = qByIndex.get(i);
    if (qi === undefined) return { ...r, q: null, verdict: "sin-tendencia" };
    return { ...r, q: qi, verdict: verdictAt({ p: qi, rate: r.ratePerMonth }, TREND_FDR) };
  });
}

/**
 * Last regime change of a series, or null. Market: PELT with a linear-trend cost on ln v (x = day
 * offsets); FX: PELT with a mean cost on daily log returns. Segments of ≥ 14 points; the segment
 * before the change starts at the previous change (or the start). Each segment gets its own verdict
 * with the window test (no gate, no FDR) at p ≤ TREND_REGIME_ALPHA plus materiality; the change is
 * returned only when the two verdicts differ. `d` = first day of the new regime.
 */
export function detectRegime(points: readonly DayValue[], kind: TrendKind): RegimeChange | null {
  const pts = cleanPoints(points);
  if (kind === "market") {
    const n = pts.length;
    if (n < 2 * TREND_PELT_MIN_SIZE) return null;
    const y = pts.map((p) => Math.log(p.v));
    const x = pts.map((p) => dayNumber(p.d));
    const changes = pelt(y, { minSize: TREND_PELT_MIN_SIZE, cost: "linear", penalty: TREND_REGIME_MARKET_PENALTY * Math.log(n), x });
    if (!changes.length) return null;
    const k = changes[changes.length - 1]!;
    const prev = changes.length > 1 ? changes[changes.length - 2]! : 0;
    const before = marketTest(pts.slice(prev, k));
    const after = marketTest(pts.slice(k));
    return regimeOf(pts[k]!.d, before, after);
  }
  const r = dailyReturns(pts);
  if (r.length < 2 * TREND_PELT_MIN_SIZE) return null;
  const changes = pelt(r, { minSize: TREND_PELT_MIN_SIZE, cost: "mean", penalty: TREND_REGIME_FX_PENALTY * Math.log(r.length) });
  if (!changes.length) return null;
  const k = changes[changes.length - 1]!;
  const prev = changes.length > 1 ? changes[changes.length - 2]! : 0;
  // Return k goes from point k to point k + 1: the new drift starts on point k.
  return regimeOf(pts[k]!.d, driftOf(r.slice(prev, k)), driftOf(r.slice(k)));
}

function regimeOf(d: string, before: { p: number; rate: number }, after: { p: number; rate: number }): RegimeChange | null {
  const verdictBefore = verdictAt(before, TREND_REGIME_ALPHA);
  const verdictAfter = verdictAt(after, TREND_REGIME_ALPHA);
  if (verdictBefore === verdictAfter) return null;
  return { d, rateBefore: before.rate, rateAfter: after.rate, verdictBefore, verdictAfter };
}

/**
 * Hysteresis (spec §5.7): the first verdict publishes at once; a different one has to come out in
 * TREND_HYSTERESIS_RUNS consecutive runs before it replaces the published one (`since` = the day it
 * does). A run that agrees with the published verdict, or a pending verdict that changes, resets the
 * count.
 */
export function advancePublished(prev: PublishedVerdict | null, today: TrendVerdict, day: string): PublishedVerdict {
  if (!prev) return { verdict: today, since: day, pending: null };
  if (today === prev.verdict) return { verdict: prev.verdict, since: prev.since, pending: null };
  const count = prev.pending?.verdict === today ? prev.pending.count + 1 : 1;
  if (count >= TREND_HYSTERESIS_RUNS) return { verdict: today, since: day, pending: null };
  return { verdict: prev.verdict, since: prev.since, pending: { verdict: today, count } };
}
