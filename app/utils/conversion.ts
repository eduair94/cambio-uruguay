// Framework-agnostic conversion + formatting math for the "Cambio Rápido" card.
//
// These are PURE functions (no Vue/Nuxt runtime, no global state) so they can be
// unit-tested in plain Node via vitest. The Vue component (`pages/index.vue`)
// imports and reuses them — it must NOT duplicate this math.
//
// Types come from the shared API contract; imported relatively so this module
// stays runtime-agnostic.
import type { ExchangeRate } from '../types/api'
import { offMarketSide, type QuoteSide } from './marketOutlier'

/** Base currency of the market: every quote is expressed against UYU. */
export const BASE_CURRENCY = 'UYU' as const

/**
 * A single quote row reduced to the fields the converter needs. `ExchangeRate`
 * already carries optional `buy`/`sell`; we keep the structural shape minimal so
 * callers (incl. the enriched `ExchangeItem` in the page) satisfy it.
 */
export type RateRow = Pick<ExchangeRate, 'origin' | 'code' | 'buy' | 'sell'>

/**
 * Resolve the conversion rate from `fromCurrency` to `toCurrency`.
 *
 * Semantics (kept identical to the original component logic):
 *  - `X -> UYU`: the user SELLS X, so we use the highest `buy` quote (best for the
 *    seller). Result = units of UYU per 1 X.
 *  - `UYU -> X`: the user BUYS X, so we use the lowest `sell` quote (best for the
 *    buyer). Result = units of X per 1 UYU = `1 / sell`.
 *  - cross-currency `X -> Y` (neither is UYU): routed through UYU, i.e.
 *    `(X -> UYU) * (UYU -> Y)`.
 *  - identical currencies return `1`.
 *
 * When `houseOrigin` is provided (anything other than `'best'`), only quotes from
 * that exchange house are considered. Missing data yields `0`.
 *
 * With `'best'`, a price the site's outlier rule rejects (`utils/marketOutlier.ts`) is never the
 * best: the converter offered the board frozen since July at 39,55 as the price of the dollar
 * while the headline above it named another casa (2026-11-11). A house picked by name always
 * gets its own price.
 *
 * `reference` is the whole market, when `rows` is a subset (a department, a channel): a
 *   handful of boards is too few to judge.
 * @returns the rate as a non-negative number (`0` when it cannot be computed).
 */
export function getExchangeRate(
  rows: readonly RateRow[],
  fromCurrency: string,
  toCurrency: string,
  houseOrigin: string = 'best',
  reference: readonly RateRow[] = rows
): number {
  if (!rows.length) return 0
  if (fromCurrency === toCurrency) return 1

  const inHouse = (row: RateRow): boolean => houseOrigin === 'best' || row.origin === houseOrigin
  const offMarket = (code: string, side: QuoteSide) =>
    houseOrigin === 'best'
      ? offMarketSide(
          reference.filter(row => row.code === code),
          code,
          side,
          rows.filter(row => row.code === code)
        )
      : () => false

  // X -> UYU : sell X to a house (use its buy price), pick the highest.
  if (toCurrency === BASE_CURRENCY) {
    const isOff = offMarket(fromCurrency, 'buy')
    let best = 0
    for (const row of rows) {
      if (!inHouse(row)) continue
      if (row.code !== fromCurrency) continue
      if (isOff(row)) continue
      const buy = row.buy ?? 0
      if (buy > best) best = buy
    }
    return best
  }

  // UYU -> X : buy X from a house (use its sell price), pick the lowest.
  if (fromCurrency === BASE_CURRENCY) {
    const isOff = offMarket(toCurrency, 'sell')
    let bestSell = 0
    for (const row of rows) {
      if (!inHouse(row)) continue
      if (row.code !== toCurrency) continue
      if (isOff(row)) continue
      const sell = row.sell ?? 0
      if (sell <= 0) continue
      if (bestSell === 0 || sell < bestSell) bestSell = sell
    }
    return bestSell > 0 ? 1 / bestSell : 0
  }

  // Cross-currency: route through UYU.
  const fromToBase = getExchangeRate(rows, fromCurrency, BASE_CURRENCY, houseOrigin, reference)
  const baseToTarget = getExchangeRate(rows, BASE_CURRENCY, toCurrency, houseOrigin, reference)
  return fromToBase * baseToTarget
}

/** Round to 2 decimals using a Number.EPSILON nudge to avoid float drift. */
export function round2(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

/** Full forward/reverse conversion result for an amount and currency pair. */
export interface ConversionResult {
  /** Rate from -> to (units of `to` per 1 `from`). */
  rate: number
  /** 1 / rate (units of `from` per 1 `to`), or 0 when rate is 0. */
  invertedRate: number
  /** `amount` converted into the target currency, rounded to 2 decimals. */
  convertedAmount: number
  /** Rate to -> from (units of `from` per 1 `to`). */
  reverseRate: number
}

/**
 * Compute the forward conversion of `amount` from `fromCurrency` to
 * `toCurrency`, plus the inverse/reverse rates used by the UI.
 */
export function convert(
  rows: readonly RateRow[],
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  houseOrigin: string = 'best',
  reference: readonly RateRow[] = rows
): ConversionResult {
  const rate = getExchangeRate(rows, fromCurrency, toCurrency, houseOrigin, reference)
  const reverseRate = getExchangeRate(rows, toCurrency, fromCurrency, houseOrigin, reference)
  return {
    rate,
    invertedRate: rate > 0 ? 1 / rate : 0,
    convertedAmount: round2(Number(amount) * rate),
    reverseRate,
  }
}

/**
 * Market-average savings of the best rate vs. the average across all houses for
 * a given currency, for a specific amount.
 *
 * Direction:
 *  - `'sell'`: user sells `currency` for UYU; "best" = highest buy, savings is
 *    the extra UYU received vs. selling at the average buy.
 *  - `'buy'`: user buys `currency` with UYU; "best" = lowest sell, savings is the
 *    UYU NOT spent vs. buying at the average sell (for the same quantity of
 *    `currency` that `amount` UYU buys at the best rate).
 *
 * @returns savings in UYU (>= 0), the best rate, and the market-average rate.
 * Returns zeros when there is insufficient data.
 */
export interface SavingsResult {
  /** Money saved (in UYU) vs. transacting at the market average. */
  savings: number
  /** Best rate available for the direction. */
  bestRate: number
  /** Arithmetic mean rate across all houses quoting this currency. */
  averageRate: number
}

export function marketAverageSavings(
  rows: readonly RateRow[],
  currency: string,
  amount: number,
  direction: 'buy' | 'sell',
  reference: readonly RateRow[] = rows
): SavingsResult {
  const empty: SavingsResult = { savings: 0, bestRate: 0, averageRate: 0 }
  if (!rows.length || currency === BASE_CURRENCY) return empty

  // The best and the average both leave out the prices the site refuses to crown: against the
  // board frozen at 39,55 the home promised "ahorrás 1,85 %" (2026-11-11).
  const isOff = offMarketSide(
    reference.filter(r => r.code === currency),
    currency,
    direction === 'sell' ? 'buy' : 'sell',
    rows.filter(r => r.code === currency)
  )

  if (direction === 'sell') {
    // Houses' buy prices for this currency.
    const buys = rows
      .filter(r => r.code === currency && (r.buy ?? 0) > 0 && !isOff(r))
      .map(r => r.buy as number)
    if (buys.length < 2) return { ...empty, bestRate: buys[0] ?? 0, averageRate: buys[0] ?? 0 }

    const bestRate = Math.max(...buys)
    const averageRate = buys.reduce((sum, v) => sum + v, 0) / buys.length
    const savings = round2((bestRate - averageRate) * Number(amount))
    return { savings: Math.max(0, savings), bestRate, averageRate }
  }

  // direction === 'buy': houses' sell prices for this currency.
  const sells = rows
    .filter(r => r.code === currency && (r.sell ?? 0) > 0 && !isOff(r))
    .map(r => r.sell as number)
  if (sells.length < 2) return { ...empty, bestRate: sells[0] ?? 0, averageRate: sells[0] ?? 0 }

  const bestRate = Math.min(...sells)
  const averageRate = sells.reduce((sum, v) => sum + v, 0) / sells.length
  // Quantity of `currency` that `amount` UYU buys at the best (lowest sell) rate.
  const quantity = Number(amount) / bestRate
  // Saving = (avg - best) cost per unit * quantity.
  const savings = round2((averageRate - bestRate) * quantity)
  return { savings: Math.max(0, savings), bestRate, averageRate }
}

/**
 * Savings for an explicit quantity of foreign currency, in either direction. Best and average
 * leave out what the site refuses to crown, judged on `reference` (the whole market).
 */
export function currencyAmountSavings(
  rows: readonly RateRow[],
  currency: string,
  quantity: number,
  direction: 'buy' | 'sell',
  reference: readonly RateRow[] = rows
): SavingsResult {
  const { bestRate, averageRate } = marketAverageSavings(rows, currency, 0, direction, reference)
  const perUnit = direction === 'sell' ? bestRate - averageRate : averageRate - bestRate
  const safeQuantity = Number.isFinite(quantity) && quantity > 0 ? quantity : 0
  return { bestRate, averageRate, savings: Math.max(0, round2(perUnit * safeQuantity)) }
}

/**
 * Format a numeric amount with es-UY thousands/decimal separators
 * (e.g. `1000.5` -> `"1.000,50"`). No currency symbol — purely the number.
 *
 * `maximumFractionDigits` defaults to 2; pass `0` for whole-number presets.
 */
export function formatAmount(value: number, maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return ''
  return new Intl.NumberFormat('es-UY', {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value)
}

/**
 * The amount a shared link asks for (`?amount=`), or null.
 *
 * Read with `Number()` and not `parseAmount`: the link is written with `toString()`, so `1.234`
 * is a decimal here, not one thousand two hundred thirty-four. Finite and positive only:
 * `?amount=Infinity` (or `1e400`) printed «Recibirías $ ∞ UYU» until 21/12/2026.
 */
export function amountFromQuery(raw: unknown): number | null {
  const text = Array.isArray(raw) ? raw[0] : raw
  if (typeof text !== 'string' || !text.trim()) return null
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? value : null
}

/**
 * Parse a user-typed amount string (es-UY style, with `.` thousands and `,`
 * decimals, or a plain JS number string) back into a number.
 * Returns `0` for empty, invalid or negative input: an amount to change is never
 * below zero, and a negative one printed «Recibirías -$ 2.070,00».
 *
 * Examples: `"1.000,50" -> 1000.5`, `"1.000" -> 1000`, `"1 000" -> 1000`,
 * `"1234.5" -> 1234.5`, `"" -> 0`.
 *
 * A dot with no comma is ambiguous, and the reader decides it the Uruguayan way
 * only when it cannot be a decimal written by someone else: groups of exactly
 * three digits after a 1–3 digit head (`1.000`, `10.000`, `1.000.000`) are
 * thousands. Until 21/12/2026 every dot without a comma was a decimal, so
 * typing `1.000` (how the preset chips next to the field print one thousand)
 * converted ONE dollar, and `1.000.000` converted nothing.
 */
export function parseAmount(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) return 0
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : 0

  // Spaces between digits (`\s` covers the no-break ones Intl prints) are grouping.
  const trimmed = raw.trim().replace(/(?<=\d)\s+(?=\d)/g, '')
  if (!trimmed) return 0

  let normalized: string
  if (trimmed.includes(',')) {
    // The comma is the es-UY decimal separator: drop dot thousands, comma to dot.
    normalized = trimmed.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(trimmed)) {
    normalized = trimmed.replace(/\./g, '')
  } else {
    normalized = trimmed
  }
  const parsed = Number(normalized)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

/**
 * An amount typed in a free text field that may carry its currency: «US$ 15.000», «$ 500.000,50».
 * Drops everything that is not a digit or a separator and reads the rest with `parseAmount`.
 *
 * Stripping every non-digit instead (as /calculadora-de-patente-uruguay did) read «15000,50» as
 * 1.500.050: the decimal comma vanished and the cents became two more digits.
 */
export function parseMoneyText(raw: string | null | undefined): number {
  return parseAmount(String(raw ?? '').replace(/[^\d.,\s]/g, ''))
}
