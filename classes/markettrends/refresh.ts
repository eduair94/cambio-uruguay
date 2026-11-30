// Corrida del termómetro (spec §6–§7): leer `marketseries` y las cotizaciones, armar el veredicto de
// cada serie, frenar una corrida flaca, armar el informe del mes cuando toca, escribir y podar.
//
// Orden: leer → armar → guarda de corrida flaca (no escribe nada, sale con 1) → informe (si toca) →
// documentos + resumen (con `latestReport` ya apuntando al informe nuevo) → poda de cohortes que
// dejaron `marketseries`. `--dry-run` hace todo lo de lectura y cálculo y ninguna escritura: ni
// índices, ni documentos, ni informe, ni poda.
//
// Las dependencias de red y Mongo entran por `deps` para que la lógica se pruebe sin base.
import { CANONICAL_FX, fetchRecentSeries } from "../predictions/series";
import { buildTrends } from "./build";
import { buildMonthlyReport, monthEnd, primaryOf } from "./report";
import { childrenOf, fxPoints, marketPoints } from "./series";
import { windowSlice } from "./verdict";
import {
  ensureTrendIndexes,
  latestReportMonth,
  loadMarketSeries,
  loadPreviousTrends,
  loadTrendSummary,
  pruneStaleTrends,
  reportExists,
  saveReportIfAbsent,
  saveTrends,
} from "./store";
import {
  TREND_VERTICALS,
  type DayValue,
  type MarketTrendDoc,
  type MarketTrendReport,
  type MarketTrendSummary,
  type TrendVerdict,
} from "./types";
import type { MarketSeriesDoc } from "../marketseries/types";

/** A run with fewer than 60 % of the previous run's series with a verdict is an outage, not a market. */
export const TREND_THIN_RATIO = 0.6;
/** Under this many series with a verdict in the previous run the thin guard does not apply. */
export const TREND_THIN_FLOOR = 20;
/** A monthly report is frozen forever: it is not written from fewer series with a verdict than this. */
export const TREND_REPORT_MIN_SERIES = 20;
/** Months of FX quotes read: the 365-day window plus slack for weekends and the 330-day percentile rule. */
export const TREND_FX_MONTHS = 13;
/** The report of month M is built on days 1..7 of M+1 (a failed day 1 retries the next days). */
export const TREND_REPORT_DAYS = 7;
/** The job did not exist on 2026-12-01's eve: the first report is November 2026 (spec §7). */
const FIRST_REPORT_MONTH = "2026-11";

const MONTEVIDEO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo", year: "numeric", month: "2-digit", day: "2-digit" });

/** YYYY-MM-DD in America/Montevideo. */
export function montevideoDay(now: Date): string {
  return MONTEVIDEO.format(now);
}

/** "2026-12" → "2026-11"; "2027-01" → "2026-12". */
export function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 2, 1));
  return d.toISOString().slice(0, 7);
}

/** Series with an eligible primary window (whatever the verdict), all markets together. */
export function seriesWithVerdict(summary: Pick<MarketTrendSummary, "markets"> | null | undefined): number {
  if (!summary?.markets) return 0;
  let n = 0;
  for (const v of TREND_VERTICALS) n += summary.markets[v]?.eligible ?? 0;
  return n;
}

/** Null when the run may write; else why not. */
export function trendThinRun(current: number, previous: number): string | null {
  if (previous < TREND_THIN_FLOOR) return null;
  return current < previous * TREND_THIN_RATIO
    ? `${current} series con veredicto contra ${previous} de la corrida anterior (menos del ${TREND_THIN_RATIO * 100} %)`
    : null;
}

/**
 * The month whose report this run has to build, or null. Days 1..7 of a month build the previous
 * month's if it is absent; with no report at all, December 2026 builds November (the first one).
 */
export function reportMonthToBuild(today: string, latest: string | null, previousExists: boolean): string | null {
  const month = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  const prev = previousMonth(month);
  if (prev < FIRST_REPORT_MONTH) return null;
  if (day >= 1 && day <= TREND_REPORT_DAYS && !previousExists) return prev;
  if (latest === null && month === "2026-12") return FIRST_REPORT_MONTH;
  return null;
}

/** The cohorts as they were on `day`: points after it dropped (the report is the month-end photo). */
export function truncateAt(docs: readonly MarketSeriesDoc[], day: string): MarketSeriesDoc[] {
  const out: MarketSeriesDoc[] = [];
  for (const doc of docs) {
    const points = (doc.points ?? []).filter((p) => p.d <= day);
    if (!points.length) continue;
    out.push({ ...doc, points, latest: points[points.length - 1]! });
  }
  return out;
}

function truncateFx(fx: Readonly<Record<string, readonly DayValue[]>>, day: string): Record<string, DayValue[]> {
  return Object.fromEntries(Object.entries(fx).map(([code, pts]) => [code, pts.filter((p) => p.d <= day)]));
}

export interface TrendRefreshDeps {
  loadMarketSeries(): Promise<MarketSeriesDoc[]>;
  loadPreviousTrends(): Promise<Map<string, MarketTrendDoc>>;
  loadTrendSummary(): Promise<MarketTrendSummary | null>;
  latestReportMonth(): Promise<string | null>;
  reportExists(month: string): Promise<boolean>;
  fetchFx(code: string): Promise<Array<{ date: string; value: number }>>;
  ensureTrendIndexes(): Promise<void>;
  saveTrends(docs: readonly MarketTrendDoc[], summary: MarketTrendSummary): Promise<void>;
  saveReportIfAbsent(report: MarketTrendReport): Promise<boolean>;
  pruneStaleTrends(asOf: string): Promise<number>;
}

export const DEFAULT_TREND_DEPS: TrendRefreshDeps = {
  loadMarketSeries,
  loadPreviousTrends,
  loadTrendSummary,
  latestReportMonth,
  reportExists,
  fetchFx: (code) => fetchRecentSeries(code, TREND_FX_MONTHS),
  ensureTrendIndexes,
  saveTrends,
  saveReportIfAbsent,
  pruneStaleTrends,
};

export interface TrendRefreshResult {
  series: number;
  withVerdict: number;
  skipped?: string;
  /** Month of the report this run inserted (null in a dry run or when none was due/inserted). */
  reportWritten: string | null;
  /** Month of the report this run built (written or, in a dry run, only printed). */
  reportBuilt: string | null;
  report: MarketTrendReport | null;
  /** Why a due report was not written (thin, or already there). */
  reportNote: string | null;
  summary: MarketTrendSummary | null;
  docs: MarketTrendDoc[];
  /** FX points read per currency (BRL is the anchor added for this job: its count is the check). */
  fxPoints: Record<string, number>;
  kept: number;
  pruned: number;
}

/** The report's verdict is confirmed on this many days before the month end (spec §7). */
export const TREND_REPORT_CONFIRM_DAYS = 2;

const addDays = (d: string, k: number): string => new Date(Date.parse(`${d}T00:00:00Z`) + k * 86_400_000).toISOString().slice(0, 10);

const median = (values: readonly number[]): number => {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/**
 * Report of `month` from data truncated at its last day, with no previous run (no hysteresis), and
 * the headline guards: the same verdict as of the two days before (each its own truncated build),
 * a median of TREND_REPORT_MIN_N listings a day in the window (the cohort's own n, which for an
 * aggregate is all its listings) and no parent/child duplicate.
 */
export function buildReportFor(
  month: string,
  marketDocs: readonly MarketSeriesDoc[],
  fx: Readonly<Record<string, readonly DayValue[]>>,
  generatedAt: string,
): { report: MarketTrendReport; withVerdict: number; series: number } {
  const day = monthEnd(month);
  const buildAt = (d: string) => {
    const truncated = truncateAt(marketDocs, d);
    return { truncated, ...buildTrends({ marketDocs: truncated, fx: truncateFx(fx, d), previous: new Map(), asOf: d, generatedAt }) };
  };
  const { truncated, docs, summary } = buildAt(day);

  const confirmations: Array<Map<string, TrendVerdict>> = [];
  for (let k = 1; k <= TREND_REPORT_CONFIRM_DAYS; k += 1) {
    const verdicts = new Map<string, TrendVerdict>();
    for (const doc of buildAt(addDays(day, -k)).docs) {
      const w = primaryOf(doc);
      if (w?.eligible) verdicts.set(doc.key, w.verdict);
    }
    confirmations.push(verdicts);
  }

  const byKey = new Map(truncated.map((d) => [d.key, d]));
  const medianN = new Map<string, number>();
  for (const doc of docs) {
    const source = byKey.get(doc.key);
    const w = primaryOf(doc);
    if (!source || !w) continue;
    const slice = windowSlice(marketPoints(source), w.days, day);
    if (slice.length) medianN.set(doc.key, median(slice.map((p) => p.n)));
  }

  const childKeys = new Map<string, Set<string>>();
  const childrenKeysOf = (key: string): Set<string> => {
    let set = childKeys.get(key);
    if (!set) {
      const parent = byKey.get(key);
      set = new Set(parent ? childrenOf(parent, byKey).map((c) => c.key) : []);
      childKeys.set(key, set);
    }
    return set;
  };

  const report = buildMonthlyReport(month, docs, generatedAt, {
    confirmations,
    medianN,
    isChildOf: (child, parent) => childrenKeysOf(parent).has(child),
  });
  return { report, withVerdict: seriesWithVerdict(summary), series: docs.length };
}

export async function refreshMarketTrends(
  opts: { dryRun: boolean; reportMonth?: string; now?: Date },
  deps: TrendRefreshDeps = DEFAULT_TREND_DEPS,
): Promise<TrendRefreshResult> {
  const now = opts.now ?? new Date();
  const asOf = montevideoDay(now);
  const generatedAt = now.toISOString();

  const marketDocs = await deps.loadMarketSeries();
  const fx: Record<string, DayValue[]> = {};
  const fxCounts: Record<string, number> = {};
  for (const code of CANONICAL_FX) {
    const pts = fxPoints(await deps.fetchFx(code));
    fxCounts[code] = pts.length;
    if (pts.length) fx[code] = pts;
  }

  const result: TrendRefreshResult = {
    series: 0,
    withVerdict: 0,
    reportWritten: null,
    reportBuilt: null,
    report: null,
    reportNote: null,
    summary: null,
    docs: [],
    fxPoints: fxCounts,
    kept: 0,
    pruned: 0,
  };

  // A forced report (--report=AAAA-MM): only that report, never the daily documents.
  if (opts.reportMonth) {
    const month = opts.reportMonth;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error(`--report inválido: ${month} (AAAA-MM)`);
    if (!opts.dryRun && monthEnd(month) >= asOf)
      throw new Error(`--report=${month}: el mes no terminó (hoy ${asOf}); un informe es una foto congelada del mes entero`);
    const built = buildReportFor(month, marketDocs, fx, generatedAt);
    result.series = built.series;
    result.withVerdict = built.withVerdict;
    result.report = built.report;
    result.reportBuilt = month;
    if (built.withVerdict < TREND_REPORT_MIN_SERIES) {
      result.reportNote = `${built.withVerdict} series con veredicto (mínimo ${TREND_REPORT_MIN_SERIES}): no se escribe`;
      result.skipped = result.reportNote;
      return result;
    }
    if (!opts.dryRun) {
      await deps.ensureTrendIndexes();
      if (await deps.saveReportIfAbsent(built.report)) result.reportWritten = month;
      else result.reportNote = `el informe ${month} ya existía: no se reescribe`;
    }
    return result;
  }

  const previous = await deps.loadPreviousTrends();
  const previousSummary = await deps.loadTrendSummary();
  const latest = await deps.latestReportMonth();
  const { docs, summary, kept } = buildTrends({ marketDocs, fx, previous, asOf, generatedAt, latestReport: latest });
  result.series = docs.length;
  result.withVerdict = seriesWithVerdict(summary);
  result.summary = summary;
  result.docs = docs;
  result.kept = kept.length;

  const thin = trendThinRun(result.withVerdict, seriesWithVerdict(previousSummary));
  if (thin) {
    result.skipped = thin;
    return result;
  }

  const prevMonth = previousMonth(asOf.slice(0, 7));
  const due = reportMonthToBuild(asOf, latest, await deps.reportExists(prevMonth));
  if (due) {
    const built = buildReportFor(due, marketDocs, fx, generatedAt);
    result.report = built.report;
    result.reportBuilt = due;
    if (built.withVerdict < TREND_REPORT_MIN_SERIES)
      result.reportNote = `${built.withVerdict} series con veredicto (mínimo ${TREND_REPORT_MIN_SERIES}): el informe ${due} no se escribe`;
  }

  if (opts.dryRun) return result;

  await deps.ensureTrendIndexes();
  if (due && result.report && !result.reportNote) {
    if (await deps.saveReportIfAbsent(result.report)) result.reportWritten = due;
    else result.reportNote = `el informe ${due} ya existía: no se reescribe`;
    if (!latest || due > latest) summary.latestReport = due;
  }
  const keptKeys = new Set(kept);
  await deps.saveTrends(
    docs.filter((d) => !keptKeys.has(d.key)),
    summary,
  );
  result.pruned = await deps.pruneStaleTrends(asOf);
  return result;
}
