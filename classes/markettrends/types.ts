// Tipos y constantes del termómetro del mercado (docs/superpowers/specs/2026-11-29-termometro-del-mercado-design.md).
import type { MarketCohortDims, MarketCohortLabels } from "../marketseries/types";

export type TrendVertical = "alquiler" | "venta" | "autos" | "fx";
export type TrendVerdict = "sube" | "baja" | "sin-tendencia";

/** One day of a series. `n` = sample size that day (listings behind the median; FX: 1). */
export interface DayValue {
  d: string;
  v: number;
  n: number;
}

/**
 * Test behind a window: "mk-ar1" = Mann-Kendall on ln(v) with the AR(1) upper-bound variance
 * correction (market medians; replaced Hamed-Rao, see classes/markettrends/verdict.ts);
 * "drift-nw" = mean of daily log returns with Newey-West s.e. and the fixed-b critical value (FX).
 */
export type TrendMethod = "mk-ar1" | "drift-nw";

export interface WindowResult {
  days: number;
  points: number;
  verdict: TrendVerdict;
  ratePerMonth: number;
  p: number;
  q: number | null;
  method: TrendMethod;
  eligible: boolean;
  reason?: "sample" | "short";
}

export interface RegimeChange {
  d: string;
  rateBefore: number;
  rateAfter: number;
  verdictBefore: TrendVerdict;
  verdictAfter: TrendVerdict;
}

export interface PublishedVerdict {
  verdict: TrendVerdict;
  since: string;
  pending: { verdict: TrendVerdict; count: number } | null;
}

export const TREND_FDR = 0.05;
export const TREND_HYSTERESIS_RUNS = 3;
/** 0,5 % por mes: un ritmo "significativo" menor no es noticia. */
export const TREND_MATERIALITY_PER_MONTH = 0.005;
export const TREND_MIN_COVERAGE = 0.8;
export const TREND_MIN_DAILY_N = 30;
export const TREND_MIX_MIN_WEIGHT = 0.7;
export const TREND_PELT_MIN_SIZE = 14;
/** Fewer points than this and a window is `short`. */
export const TREND_MIN_POINTS = 10;
/**
 * Regime change: each segment's verdict needs p ≤ this (plus materiality). Stricter than 0,05
 * because PELT picks the split that makes the two segments look most different, so a per-segment
 * test at 0,05 is anti-conservative after the selection (measured: 6 % false regime changes on
 * AR(1) φ = 0,9 noise with 0,01, 4 % with 0,005).
 */
export const TREND_REGIME_ALPHA = 0.005;
/** PELT penalty, × ln n, for the market "linear" cost: 3·k·ln n with k = 3 (level, slope, location). */
export const TREND_REGIME_MARKET_PENALTY = 9;
/** PELT penalty, × ln n, for the FX "mean" cost on daily log returns. */
export const TREND_REGIME_FX_PENALTY = 3;

export const MARKET_TREND_WINDOWS = [30, 60, 90] as const;
export const FX_TREND_WINDOWS = [30, 90, 365] as const;

/** The page a series links to (the app turns it into a path). */
export type TrendLink =
  | { kind: "barrio"; department: string; neighborhood: string }
  | { kind: "modelo"; slug: string }
  | { kind: "cotizacion"; code: string }
  | { kind: "evolucion"; vertical: "alquiler" | "venta" | "autos" };

/** Which series the verdict was computed on: the cohort's own median or the mix-adjusted one. */
export type TrendBasis = "median" | "mix-adjusted";

/** Stored in `markettrends`, one per series; key = the `marketseries` key or `fx|<CODE>`. */
export interface MarketTrendDoc {
  key: string;
  vertical: TrendVertical;
  label: string;
  labels: MarketCohortLabels | null;
  dims: MarketCohortDims | null;
  currency: string;
  link: TrendLink;
  basis: TrendBasis;
  /** Day of the run (YYYY-MM-DD). */
  updatedAt: string;
  /** Last day with data behind the verdict. */
  dataAsOf: string;
  latest: { v: number; n: number };
  /** Keyed by window days ("30", "60", "90" / "30", "90", "365"); a window the series does not span yet is absent. */
  windows: Record<string, WindowResult>;
  primaryWindow: number;
  regime: RegimeChange | null;
  published: PublishedVerdict | null;
  /** Today's (pre-hysteresis) verdict of the primary window, one per run, last TREND_HISTORY_MAX. */
  history: Array<{ d: string; verdict: TrendVerdict }>;
  fx?: { percentile1y: number; min1y: number; max1y: number };
}

export interface TrendCounts {
  sube: number;
  baja: number;
  sinTendencia: number;
  eligible: number;
}

/** A month without any clear move carries one headline with no series behind it (vertical/seriesKey/link null). */
export interface MarketTrendHeadline {
  text: string;
  vertical: TrendVertical | null;
  seriesKey: string | null;
  n: number;
  ratePerMonth: number;
  windowDays: number;
  link: TrendLink | null;
}

/** Stored in `markettrendreports`, one per month (key = AAAA-MM); frozen once written. */
export interface MarketTrendReport {
  key: string;
  month: string;
  dataAsOf: string;
  generatedAt: string;
  headlines: MarketTrendHeadline[];
  counts: Record<TrendVertical, TrendCounts>;
}

export interface MoverRow {
  key: string;
  label: string;
  vertical: TrendVertical;
  verdict: TrendVerdict;
  ratePerMonth: number;
  windowDays: number;
  n: number;
  link: TrendLink;
}

/** Stored in `markettrendmetas` as `summary`: what the hub page draws. */
export interface MarketTrendSummary {
  key: "summary";
  generatedAt: string;
  dataAsOf: string;
  markets: Record<TrendVertical, TrendCounts>;
  /** Up to TREND_MOVERS_MAX per market, grouped by market, by listings within each. */
  movers: { up: MoverRow[]; down: MoverRow[] };
  fx: MoverRow[];
  latestReport: string | null;
}

export const TREND_VERTICALS: readonly TrendVertical[] = ["alquiler", "venta", "autos", "fx"];
export const TREND_HISTORY_MAX = 120;
/**
 * Movers kept per market (alquiler, venta, autos) and direction in `summary.movers`, the ones with
 * the most listings behind them; the hub shows the first three of each.
 */
export const TREND_MOVERS_MAX = 10;
export const TREND_REPORT_HEADLINES_MAX = 8;
/**
 * A market headline needs a median of this many listings a day within its window: the 30/day gate
 * lets a beach town at n = 33 read −20 % a month, true of those 33 asking prices but not a headline.
 */
export const TREND_REPORT_MIN_N = 100;
/** Ratio cap for a stored monthly rate (100 000 % a month): only absurd input gets there. */
export const TREND_RATE_CAP = 1000;
