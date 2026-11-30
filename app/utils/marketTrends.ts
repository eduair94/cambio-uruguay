// Contrato público del termómetro del mercado (¿sube, baja o no hay tendencia clara?).
// Espejo de classes/markettrends/types.ts — la app no importa la raíz; tests/unit/marketTrends.test.ts
// compara las constantes leyendo esos archivos como texto. Escribe el job `currency-market-trends`
// (docs/app/MARKET_TRENDS.md).
import { carMarketPath } from './cars'
import { currencySlug, type CurrencyCode } from './currencyPages'
import {
  isMarketSeriesKey,
  marketDay,
  marketPct,
  type MarketCohortDims,
  type MarketSeriesDoc,
} from './marketSeries'
import { rentalBarrioPath } from './rentalBarrio'

export type TrendVertical = 'alquiler' | 'venta' | 'autos' | 'fx'
export type TrendVerdict = 'sube' | 'baja' | 'sin-tendencia'
/** "mk-ar1": Mann-Kendall with the AR(1) correction (markets); "drift-nw": Newey-West drift (FX). */
export type TrendMethod = 'mk-ar1' | 'drift-nw'
export type TrendBasis = 'median' | 'mix-adjusted'

export interface WindowResult {
  days: number
  points: number
  verdict: TrendVerdict
  ratePerMonth: number
  p: number
  q: number | null
  method: TrendMethod
  eligible: boolean
  reason?: 'sample' | 'short'
}
export interface RegimeChange {
  d: string
  rateBefore: number
  rateAfter: number
  verdictBefore: TrendVerdict
  verdictAfter: TrendVerdict
}
export interface PublishedVerdict {
  verdict: TrendVerdict
  since: string
  pending: { verdict: TrendVerdict; count: number } | null
}
export type TrendLink =
  | { kind: 'barrio'; department: string; neighborhood: string }
  | { kind: 'modelo'; slug: string }
  | { kind: 'cotizacion'; code: string }
  | { kind: 'evolucion'; vertical: 'alquiler' | 'venta' | 'autos' }

export interface MarketTrendDoc {
  key: string
  vertical: TrendVertical
  label: string
  labels: MarketSeriesDoc['labels'] | null
  dims: MarketCohortDims | null
  currency: string
  link: TrendLink
  basis: TrendBasis
  updatedAt: string
  dataAsOf: string
  latest: { v: number; n: number }
  windows: Record<string, WindowResult>
  primaryWindow: number
  regime: RegimeChange | null
  published: PublishedVerdict | null
  history?: Array<{ d: string; verdict: TrendVerdict }>
  fx?: { percentile1y: number; min1y: number; max1y: number }
}
/** What the APIs send: the doc without its verdict history. */
export type MarketTrendPublicDoc = Omit<MarketTrendDoc, 'history'>

export interface TrendCounts {
  sube: number
  baja: number
  sinTendencia: number
  eligible: number
}
export interface MarketTrendHeadline {
  text: string
  vertical: TrendVertical | null
  seriesKey: string | null
  n: number
  ratePerMonth: number
  windowDays: number
  link: TrendLink | null
}
export interface MarketTrendReport {
  key: string
  month: string
  dataAsOf: string
  generatedAt: string
  headlines: MarketTrendHeadline[]
  counts: Record<TrendVertical, TrendCounts>
}
export interface MoverRow {
  key: string
  label: string
  vertical: TrendVertical
  verdict: TrendVerdict
  ratePerMonth: number
  windowDays: number
  n: number
  link: TrendLink
}
export interface MarketTrendSummary {
  key: 'summary'
  generatedAt: string
  dataAsOf: string
  markets: Record<TrendVertical, TrendCounts>
  movers: { up: MoverRow[]; down: MoverRow[] }
  fx: MoverRow[]
  latestReport: string | null
}

export const MARKET_TREND_WINDOWS = [30, 60, 90] as const
export const FX_TREND_WINDOWS = [30, 90, 365] as const
export const TREND_HYSTERESIS_RUNS = 3
export const TREND_MIN_DAILY_N = 30
/** The four quotes the job follows (`FX_ORDER` in classes/markettrends/build.ts). */
export const MARKET_TREND_FX_CODES = ['USD', 'EUR', 'BRL', 'ARS'] as const
export const MARKET_TRENDS_PATH = '/termometro-del-mercado-uruguay'
/** `/api/market-trends/series?keys=` takes at most this many keys. */
export const MARKET_TRENDS_MAX_KEYS = 20
/** "AAAA-MM", the key of a monthly report. */
export const MARKET_TREND_MONTH_PATTERN = /^\d{4}-(?:0[1-9]|1[0-2])$/
/** A month's change below this (per month) is never a verdict, however significant. */
export const TREND_MATERIALITY_PER_MONTH = 0.005
/** A report headline needs at least this median of adverts per day (`TREND_REPORT_MIN_N`). */
export const TREND_REPORT_MIN_N = 100
/** The first monthly report (`FIRST_REPORT_MONTH` in classes/markettrends/refresh.ts). */
export const MARKET_TRENDS_FIRST_REPORT = '2026-11'
/** First day of the daily series the job reads (`currency-market-series` arrancó ese día). */
export const MARKET_TRENDS_SERIES_SINCE = '2026-09-18'

/**
 * First Montevideo day the barrio page (/alquiler/<dep>/<barrio>) shows its rent trend. Until then
 * the endpoint answers `{ trend: null }`: those pages are inside the open measurement window of
 * `fichas-alquiler-calle-precio-total-y-miga-al-barrio` (docs/seo/experiments.json, shipped
 * 2026-11-08), and a new block there would be measured as part of that change. Day 29 after the
 * ship, the first day a change on the same routes no longer overlaps it.
 */
export const MARKET_TRENDS_BARRIO_FROM = '2026-12-07'

/** Whether the barrio block may show, by Montevideo date (UTC-3 all year). */
export function barrioTrendOpen(now: Date = new Date()): boolean {
  const day = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)
  return day >= MARKET_TRENDS_BARRIO_FROM
}

/** The caveat every coastal dollar rent carries, on the hub, the report and the report's posts. */
export const MARKET_TRENDS_SEASONAL_NOTE =
  'En Maldonado y Rocha el verano mueve los alquileres en dólares: es temporada, no necesariamente tendencia.'

/** A rent series in dollars of Maldonado or Rocha (department or one of its barrios). */
export function isSeasonalRentalKey(seriesKey: unknown): boolean {
  if (typeof seriesKey !== 'string' || !seriesKey.startsWith('alquiler|USD|')) return false
  const scope = seriesKey.split('|').pop() ?? ''
  return /^(?:d:(?:maldonado|rocha)|b:(?:maldonado|rocha):.+)$/.test(scope)
}

/** Whether any of these headlines needs the seasonal caveat. */
export const hasSeasonalHeadline = (
  headlines: ReadonlyArray<Pick<MarketTrendHeadline, 'seriesKey'>> | null | undefined
): boolean => Array.isArray(headlines) && headlines.some(h => isSeasonalRentalKey(h?.seriesKey))

const FX_KEY_PATTERN = new RegExp(`^fx\\|(?:${MARKET_TREND_FX_CODES.join('|')})$`)

/** A `markettrends` key: a `marketseries` key or `fx|<CODE>`; validated before touching Mongo. */
export const isMarketTrendKey = (value: unknown): value is string =>
  isMarketSeriesKey(value) || (typeof value === 'string' && FX_KEY_PATTERN.test(value))

/**
 * Mirror of `marketSlug` in classes/marketseries/cohorts.ts: accents, case and spacing are the only
 * equivalences. The barrio endpoint builds the backend's `b:<dep>:<barrio>` keys with it.
 */
export const marketSlug = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')

/** The national cohort each evolution page answers for. */
export const MARKET_TREND_NATIONAL_KEYS = {
  alquiler: 'alquiler|UYU|todas|any|uy',
  venta: 'venta|USD|todas|any|uy',
  autos: 'autos|USD|all',
} as const

/** Candidate keys of a barrio's "all homes" rent series, one per raw spelling of its name. */
export function barrioTrendKeys(department: string, spellings: readonly string[]): string[] {
  const dep = marketSlug(department)
  if (!dep) return []
  const out = new Set<string>()
  for (const spelling of spellings) {
    const barrio = marketSlug(spelling)
    if (barrio) out.add(`alquiler|UYU|todas|any|b:${dep}:${barrio}`)
  }
  return [...out].filter(key => isMarketTrendKey(key))
}

/** The document with the most adverts behind its latest point (ties: the smallest key), or null. */
export function pickLargestTrend<T extends Pick<MarketTrendPublicDoc, 'key' | 'latest'>>(
  docs: readonly T[]
): T | null {
  let best: T | null = null
  for (const doc of docs) {
    const n = Number.isFinite(doc?.latest?.n) ? doc.latest.n : -1
    const bestN = best ? best.latest.n : -Infinity
    if (!best || n > bestN || (n === bestN && doc.key < best.key)) best = doc
  }
  return best
}

const EVOLUTION_PATH: Record<'alquiler' | 'venta' | 'autos', string> = {
  alquiler: '/evolucion-precio-alquileres-uruguay',
  venta: '/evolucion-precio-viviendas-uruguay',
  autos: '/evolucion-precio-autos-usados-uruguay',
}

const nonEmpty = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== ''

/**
 * The page a trend links to, or null for a link the job wrote malformed (the models are
 * `strict: false`: a missing field must drop the link, not throw during SSR).
 */
export function trendLinkPath(link: TrendLink | null | undefined): string | null {
  if (!link || typeof link !== 'object') return null
  switch (link.kind) {
    case 'barrio':
      if (!nonEmpty(link.department) || !nonEmpty(link.neighborhood)) return null
      return rentalBarrioPath(link.department, link.neighborhood)
    case 'modelo':
      return nonEmpty(link.slug) ? carMarketPath(link.slug) : null
    case 'cotizacion': {
      if (!nonEmpty(link.code)) return null
      const slug = currencySlug(link.code as CurrencyCode)
      return slug ? `/cotizacion/${slug}` : null
    }
    case 'evolucion':
      return EVOLUTION_PATH[link.vertical] ?? null
    default:
      return null
  }
}

/** A day string the job writes ("2026-11-30"); anything else is not rendered. */
export const isTrendDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

/** The change over `days` of a monthly rate, es-UY, one decimal, no sign: (0.0123, 30) → "1,2 %". */
export function formatRate(rate: number, days: number): string {
  const v = Math.abs(((Number.isFinite(rate) ? rate : 0) * days) / 30) * 100
  return `${v.toLocaleString('es-UY', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
}

/** "12/10" ("12/10/2025" when the year is not `ref`'s). */
function shortDay(day: string, ref: string): string {
  const full = marketDay(day)
  return day.slice(0, 4) === ref.slice(0, 4) ? full.replace(/\/\d{4}$/, '') : full
}

export function primaryWindowOf(doc: MarketTrendPublicDoc): WindowResult | null {
  return doc.windows?.[String(doc.primaryWindow)] ?? null
}

export interface VerdictCopy {
  title: string
  detail: string
  tone: 'up' | 'down' | 'flat'
}

const fxMoney = (value: number): string =>
  `$ ${value.toLocaleString('es-UY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: Math.abs(value) < 1 ? 4 : 2,
  })}`

/**
 * The block's headline, from the PUBLISHED verdict only (it moves after three runs in a row). Null
 * when there is nothing honest to say: no published verdict, or a market whose primary window has
 * too few adverts (its "sin tendencia" would be a lack of data, not a finding), or a document
 * missing the fields the text reads (the models are `strict: false`: a malformed row must not
 * throw during SSR).
 */
export function verdictCopy(doc: MarketTrendPublicDoc | null | undefined): VerdictCopy | null {
  const published = doc?.published
  const w = doc ? primaryWindowOf(doc) : null
  if (!doc || !published || !w) return null
  if (!Number.isFinite(doc.latest?.n) || typeof doc.dataAsOf !== 'string') return null
  const fx = doc.vertical === 'fx'
  if (!fx && !w.eligible) return null
  if (fx && !Number.isFinite(doc.latest.v)) return null
  const window = `últimos ${w.days} días`
  const detail = fx
    ? `Último dato: ${fxMoney(doc.latest.v)} el ${marketDay(doc.dataAsOf)}.`
    : `Mediana de los precios pedidos en ${doc.latest.n.toLocaleString('es-UY')} avisos, al ${marketDay(doc.dataAsOf)}.`
  if (published.verdict === 'sin-tendencia')
    return { title: `Sin tendencia clara en los ${window}`, detail, tone: 'flat' }
  const up = published.verdict === 'sube'
  const word = fx ? (up ? 'Sube' : 'Baja') : up ? 'Suben' : 'Bajan'
  // Today's window has to carry the same verdict, which already passed significance and the
  // materiality floor: a positive rate alone could read "Suben: 0,0 % por mes".
  if (w.verdict === published.verdict && Number.isFinite(w.ratePerMonth))
    return {
      title: `${word}: ${marketPct(w.ratePerMonth)} por mes (${window})`,
      detail,
      tone: up ? 'up' : 'down',
    }
  // The hysteresis still holds the old verdict while today's window no longer confirms it.
  if (typeof published.since !== 'string') return null
  return {
    title: `${word} desde el ${shortDay(published.since, doc.dataAsOf)}`,
    detail: `${detail} El ritmo de los ${window} ya no lo confirma: el veredicto cambia si eso se repite ${TREND_HYSTERESIS_RUNS} días seguidos.`,
    tone: up ? 'up' : 'down',
  }
}

/**
 * "Cambió de ritmo el 12/10: de +0,4 % a +1,1 % por mes." Only when the regime's new verdict is the
 * published one: under "Suben desde…" or "Sin tendencia clara", a "-1,1 %" would read as today's
 * rate. Null without a regime change.
 */
export function regimeCopy(doc: MarketTrendPublicDoc | null | undefined): string | null {
  const r = doc?.regime
  if (!doc || !r || typeof doc.dataAsOf !== 'string' || typeof r.d !== 'string') return null
  if (!doc.published || r.verdictAfter !== doc.published.verdict) return null
  if (!Number.isFinite(r.rateBefore) || !Number.isFinite(r.rateAfter)) return null
  return `Cambió de ritmo el ${shortDay(r.d, doc.dataAsOf)}: de ${marketPct(r.rateBefore)} a ${marketPct(r.rateAfter)} por mes.`
}

/** Where today's quote sits in the last year. Null without `fx`. */
export function fxPositionCopy(doc: MarketTrendPublicDoc | null | undefined): string | null {
  const fx = doc?.fx
  // The models are `strict: false`: a row missing its range must not print "mínimo $ NaN".
  if (!fx || ![fx.percentile1y, fx.min1y, fx.max1y].every(Number.isFinite)) return null
  return `Percentil ${fx.percentile1y} del último año: el ${fx.percentile1y} % de los días cotizó igual o más barato que hoy (mínimo ${fxMoney(fx.min1y)}, máximo ${fxMoney(fx.max1y)}).`
}

/** Whether MarketTrendVerdict draws anything for this doc (a page can skip its wrapper). */
export function trendRenders(doc: MarketTrendPublicDoc | null | undefined): boolean {
  return verdictCopy(doc) !== null || (doc?.vertical === 'fx' && fxPositionCopy(doc) !== null)
}

/** One line under the verdict: what was measured and how. */
export function methodNote(doc: MarketTrendPublicDoc): string {
  return doc.vertical === 'fx'
    ? 'Cotización de referencia de cada día; tendencia por deriva con Newey-West. El veredicto cambia sólo si se repite tres días seguidos.'
    : 'Son precios pedidos en avisos, no de contratos ni ventas cerradas. Tendencia por Mann-Kendall con corrección por autocorrelación; el veredicto cambia sólo si se repite tres días seguidos.'
}

/** "Misma oferta, 30 días: -0,4 % (120 avisos)" — each advert against its own price. */
export function sameOfferCopy(
  same: { chg: number | null; n: number } | null | undefined
): string | null {
  if (!same || typeof same.chg !== 'number' || !Number.isFinite(same.chg)) return null
  return `Misma oferta, 30 días: ${marketPct(same.chg)} (${same.n.toLocaleString('es-UY')} avisos contra su propio precio)`
}

// ---- the hub and the monthly report pages -------------------------------------------------------

const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

/** A valid report key ("2026-11"); the page validates its param with it before any request. */
export const isReportMonth = (value: unknown): value is string =>
  typeof value === 'string' && MARKET_TREND_MONTH_PATTERN.test(value)

/** "2026-11" → "noviembre de 2026". */
export function reportMonthLabel(month: string): string {
  const [year, m] = month.split('-')
  return `${MONTHS_ES[Number(m) - 1] ?? month} de ${year}`
}

/** "/termometro-del-mercado-uruguay/2026-11". */
export const reportPath = (month: string): string => `${MARKET_TRENDS_PATH}/${month}`

/** The report page's title, without the brand (≤ 43 characters, so the brand fits in 60). */
export const reportTitle = (month: string): string => `Termómetro de ${reportMonthLabel(month)}`

/** The report covers everything since the series began: the first one, about ten weeks. */
export function reportCoverageNote(month: string): string | null {
  if (month !== MARKET_TRENDS_FIRST_REPORT) return null
  return `Es el primer informe: en alquileres, viviendas y autos cubre unas 10 semanas, desde el ${marketDay(MARKET_TRENDS_SERIES_SINCE)}, el día en que empezaron sus series diarias; las cotizaciones tienen historia más larga.`
}

/**
 * What the report's figures are: the trend estimated over each headline's window, not the change
 * from the previous month. "Las cifras son la tendencia estimada en los últimos 60 días en los
 * mercados y 90 días en las cotizaciones, no el cambio de octubre a noviembre." Null without a
 * headline that carries a figure.
 */
export function reportWindowNote(
  report: Pick<MarketTrendReport, 'month' | 'headlines'> | null | undefined
): string | null {
  if (!report || !isReportMonth(report.month) || !Array.isArray(report.headlines)) return null
  const days = (fx: boolean): string | null => {
    const set = new Set<number>()
    for (const h of report.headlines)
      if (h?.seriesKey && h.vertical && (h.vertical === 'fx') === fx && h.windowDays > 0)
        set.add(h.windowDays)
    const list = [...set].sort((a, b) => a - b)
    return list.length ? `${list.join(' o ')} días` : null
  }
  const market = days(false)
  const fx = days(true)
  if (!market && !fx) return null
  const span = [market && `${market} en los mercados`, fx && `${fx} en las cotizaciones`]
    .filter(Boolean)
    .join(' y ')
  const m = Number(report.month.slice(5, 7))
  return `Las cifras son la tendencia estimada en los últimos ${span}, no el cambio de ${MONTHS_ES[(m + 10) % 12]} a ${MONTHS_ES[m - 1]}.`
}

/** Autos lose value with age: part of a "bajan" within a model and year is that, not the market. */
export const MARKET_TRENDS_AUTOS_AGE_NOTE =
  'En autos, un mismo modelo y año también pierde valor a medida que envejece: parte de un «bajan» es eso.'

export const TREND_VERTICAL_LABEL: Readonly<Record<TrendVertical, string>> = Object.freeze({
  alquiler: 'Alquileres',
  venta: 'Viviendas en venta',
  autos: 'Autos usados',
  fx: 'Cotizaciones',
})

/** A mover's rate, in the convention `verdictCopy` uses: "+1,2 % por mes (últimos 60 días)". */
export function moverRateCopy(row: Pick<MoverRow, 'ratePerMonth' | 'windowDays'>): string {
  return `${marketPct(row.ratePerMonth)} por mes (últimos ${row.windowDays} días)`
}

/** "3 suben, 1 baja y 12 sin tendencia clara, de 16 con datos suficientes." Null without data. */
export function countsCopy(c: TrendCounts | null | undefined): string | null {
  if (!c || ![c.sube, c.baja, c.sinTendencia, c.eligible].every(Number.isFinite)) return null
  if (c.eligible <= 0) return null
  const verb = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  return `${verb(c.sube, 'sube', 'suben')}, ${verb(c.baja, 'baja', 'bajan')} y ${c.sinTendencia} sin tendencia clara, de ${c.eligible} con datos suficientes.`
}

/** The page a report headline links to, or null for "ningún mercado se movió". */
export const headlineLinkPath = (
  h: Pick<MarketTrendHeadline, 'link'> | null | undefined
): string | null => trendLinkPath(h?.link)

/**
 * A stored report made safe to render: its month is the validated `key` (a report's key IS its
 * month), and only headlines with text survive. Null when the key is not a month or there is no
 * headline list. The pages and the social feeds read a report only through this.
 */
export function sanitizeTrendReport(doc: unknown): MarketTrendReport | null {
  if (!doc || typeof doc !== 'object') return null
  const raw = doc as Partial<MarketTrendReport>
  if (!isReportMonth(raw.key) || !Array.isArray(raw.headlines)) return null
  const headlines = raw.headlines.filter(
    (h): h is MarketTrendHeadline => !!h && typeof h === 'object' && nonEmpty(h.text)
  )
  if (!headlines.length) return null
  return {
    ...(raw as MarketTrendReport),
    key: raw.key,
    month: raw.key,
    headlines,
    counts: (raw.counts && typeof raw.counts === 'object'
      ? raw.counts
      : {}) as MarketTrendReport['counts'],
  }
}

/** A mover the hub can show: a label, a finite rate and a link that resolves. */
export function moverRows(
  rows: readonly MoverRow[] | null | undefined,
  vertical: TrendVertical,
  limit: number
): Array<MoverRow & { path: string }> {
  if (!Array.isArray(rows)) return []
  const out: Array<MoverRow & { path: string }> = []
  for (const row of rows) {
    if (!row || row.vertical !== vertical || !nonEmpty(row.label)) continue
    if (!Number.isFinite(row.ratePerMonth) || !Number.isFinite(row.windowDays)) continue
    const path = trendLinkPath(row.link)
    if (!path) continue
    out.push({ ...row, path })
    if (out.length >= limit) break
  }
  return out
}

/**
 * What the report page throws, or null to render: a failed API call that is not a 4xx (the API
 * answers 503 when Mongo does not; a network error has no status) is a 503, so a report that exists
 * is never served as a 404; no report is a 404.
 */
export function reportPageFailure(
  error: { statusCode?: number } | null | undefined,
  report: MarketTrendReport | null
): { statusCode: number; statusMessage: string } | null {
  const status = error?.statusCode
  const clientError = typeof status === 'number' && status >= 400 && status < 500
  if (error && !clientError)
    return { statusCode: 503, statusMessage: 'Informe no disponible por ahora' }
  if (!report) return { statusCode: 404, statusMessage: 'Informe no encontrado' }
  return null
}
