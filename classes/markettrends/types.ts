// Tipos y constantes del termómetro del mercado (docs/superpowers/specs/2026-11-29-termometro-del-mercado-design.md).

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
