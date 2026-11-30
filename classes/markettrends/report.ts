// Informe mensual del termómetro (spec §7): titulares por plantilla —nunca texto generado— con las
// cifras de cada serie que pasó el veredicto, ordenados por cantidad de avisos detrás (no por tamaño
// del cambio: el cambio más grande suele ser la cohorte más chica). Las cotizaciones no tienen
// avisos detrás y van primero —son el dato central del sitio—, pero dos como máximo (las de mayor
// movimiento): con cuatro monedas podían ocupar la mitad del informe.
//
// Los documentos de entrada salen de `buildTrends` con `asOf` = último día del mes y `previous`
// vacío, así que el veredicto de la ventana principal es el de la foto a fin de mes, sin histéresis.
import {
  TREND_REPORT_HEADLINES_MAX,
  TREND_REPORT_MIN_N,
  TREND_VERTICALS,
  type MarketTrendDoc,
  type MarketTrendHeadline,
  type MarketTrendReport,
  type TrendCounts,
  type TrendVerdict,
  type TrendVertical,
  type WindowResult,
} from "./types";

export const EMPTY_MONTH_HEADLINE = "Ningún mercado se movió de forma clara este mes";
/** At most this many of the report's headlines are exchange rates. */
export const TREND_REPORT_FX_HEADLINES_MAX = 2;

const DAY_MS = 86_400_000;

/** "2026-11" → "2026-11-30". */
export function monthEnd(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m!, 1) - DAY_MS).toISOString().slice(0, 10);
}

/** Percentage for a headline: es-UY, one decimal, no sign ("1,8 %"). */
export function headlinePct(ratio: number): string {
  const v = Math.abs(ratio * 100);
  return `${v.toLocaleString("es-UY", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
}

export function primaryOf(doc: MarketTrendDoc): WindowResult | null {
  return doc.windows[String(doc.primaryWindow)] ?? null;
}

const emptyCounts = (): TrendCounts => ({ sube: 0, baja: 0, sinTendencia: 0, eligible: 0 });

export function emptyCountsByVertical(): Record<TrendVertical, TrendCounts> {
  return Object.fromEntries(TREND_VERTICALS.map((v) => [v, emptyCounts()])) as Record<TrendVertical, TrendCounts>;
}

/** Text of one headline; null when the primary window has no clear move. */
export function headlineText(doc: MarketTrendDoc): string | null {
  const w = primaryOf(doc);
  if (!w || !w.eligible || w.verdict === "sin-tendencia") return null;
  const up = w.verdict === "sube";
  const pct = headlinePct((w.ratePerMonth * w.days) / 30);
  if (doc.vertical !== "fx") return `${doc.label}: ${up ? "subieron" : "bajaron"} ${pct} en ${w.days} días`;
  const base = `El ${doc.label.toLowerCase()} ${up ? "subió" : "bajó"} ${pct} en ${w.days} días`;
  const p = doc.fx?.percentile1y;
  if (p === undefined || !Number.isFinite(p)) return base;
  if (p >= 80) return `${base} y está en el ${Math.max(1, 100 - p)} % más alto del último año`;
  if (p <= 20) return `${base} y está en el ${Math.max(1, p)} % más bajo del último año`;
  return base;
}

/**
 * Extra conditions a headline has to meet (spec §7). Each one is applied only when given, so the
 * template and ordering can be tested on their own; `buildReportFor` (refresh.ts) always gives all
 * three.
 */
export interface ReportGuards {
  /**
   * Primary-window verdicts of the same series built as of monthEnd−1 and monthEnd−2 (empty
   * previous each). A headline needs the same `sube`/`baja` in every one of them: a q near 0,05
   * flips with a one-day shift of the window, and a frozen report has no hysteresis.
   */
  confirmations?: ReadonlyArray<ReadonlyMap<string, TrendVerdict>>;
  /** Median daily n of each MARKET series within its primary window; < TREND_REPORT_MIN_N (or absent) → no headline. */
  medianN?: ReadonlyMap<string, number>;
  /** Whether `child` is one of the fine sub-cohorts composing `parent` (`childrenOf`). */
  isChildOf?: (child: string, parent: string) => boolean;
}

/** Two related series whose listings differ by at most this ratio say the same thing: the parent stays. */
export const TREND_REPORT_DUPLICATE_N_RATIO = 0.05;

const sameN = (a: number, b: number): boolean => Math.abs(a - b) <= TREND_REPORT_DUPLICATE_N_RATIO * Math.max(a, b);

export function buildMonthlyReport(month: string, docs: readonly MarketTrendDoc[], generatedAt: string, guards: ReportGuards = {}): MarketTrendReport {
  const counts = emptyCountsByVertical();
  const found: Array<{ doc: MarketTrendDoc; w: WindowResult; text: string }> = [];
  let dataAsOf = "";
  for (const doc of docs) {
    if (doc.dataAsOf > dataAsOf) dataAsOf = doc.dataAsOf;
    const w = primaryOf(doc);
    if (!w || !w.eligible) continue;
    const c = counts[doc.vertical];
    c.eligible += 1;
    if (w.verdict === "sube") c.sube += 1;
    else if (w.verdict === "baja") c.baja += 1;
    else c.sinTendencia += 1;
    const text = headlineText(doc);
    if (!text) continue;
    if (guards.confirmations && !guards.confirmations.every((m) => m.get(doc.key) === w.verdict)) continue;
    if (guards.medianN && doc.vertical !== "fx" && !((guards.medianN.get(doc.key) ?? 0) >= TREND_REPORT_MIN_N)) continue;
    found.push({ doc, w, text });
  }
  const byKey = (a: { doc: MarketTrendDoc }, b: { doc: MarketTrendDoc }): number => (a.doc.key < b.doc.key ? -1 : a.doc.key > b.doc.key ? 1 : 0);
  const move = (x: { w: WindowResult }): number => Math.abs(x.w.ratePerMonth * x.w.days);
  // FX first (no listings behind them, and the site's central figure), but at most
  // TREND_REPORT_FX_HEADLINES_MAX of them — the biggest moves — so the markets keep the report.
  const fx = found
    .filter((x) => x.doc.vertical === "fx")
    .sort((a, b) => move(b) - move(a) || byKey(a, b))
    .slice(0, TREND_REPORT_FX_HEADLINES_MAX);
  const sorted = found.filter((x) => x.doc.vertical !== "fx").sort((a, b) => b.doc.latest.n - a.doc.latest.n || byKey(a, b));
  // Parent/child duplicates ("Viviendas de 2 dormitorios en Tres Cruces" and its apartments, with
  // the same listings behind them): only the broader one stays, in the place of the first seen.
  const markets: typeof sorted = [];
  const isChildOf = guards.isChildOf;
  for (const cand of sorted) {
    if (!isChildOf) {
      markets.push(cand);
      continue;
    }
    const i = markets.findIndex(
      (sel) => sameN(sel.doc.latest.n, cand.doc.latest.n) && (isChildOf(cand.doc.key, sel.doc.key) || isChildOf(sel.doc.key, cand.doc.key)),
    );
    if (i < 0) markets.push(cand);
    else if (isChildOf(markets[i]!.doc.key, cand.doc.key)) markets[i] = cand;
  }
  const headlines: MarketTrendHeadline[] = [...fx, ...markets].slice(0, TREND_REPORT_HEADLINES_MAX).map(({ doc, w, text }) => ({
    text,
    vertical: doc.vertical,
    seriesKey: doc.key,
    n: doc.latest.n,
    ratePerMonth: w.ratePerMonth,
    windowDays: w.days,
    link: doc.link,
  }));
  if (!headlines.length)
    headlines.push({
      text: EMPTY_MONTH_HEADLINE,
      vertical: null,
      seriesKey: null,
      n: 0,
      ratePerMonth: 0,
      windowDays: 0,
      link: null,
    });
  return { key: month, month, dataAsOf: dataAsOf || monthEnd(month), generatedAt, headlines, counts };
}
