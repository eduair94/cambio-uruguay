import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  barrioTrendKeys,
  barrioTrendOpen,
  formatRate,
  FX_TREND_WINDOWS,
  fxPositionCopy,
  hasSeasonalHeadline,
  isMarketTrendKey,
  isSeasonalRentalKey,
  MARKET_TREND_FX_CODES,
  MARKET_TRENDS_BARRIO_FROM,
  MARKET_TREND_NATIONAL_KEYS,
  MARKET_TREND_WINDOWS,
  marketSlug,
  methodNote,
  pickLargestTrend,
  regimeCopy,
  sameOfferCopy,
  TREND_HYSTERESIS_RUNS,
  TREND_MIN_DAILY_N,
  trendLinkPath,
  trendRenders,
  verdictCopy,
  type MarketTrendPublicDoc,
  type WindowResult,
} from '../../utils/marketTrends'
import { rentalBarrioPath } from '../../utils/rentalBarrio'

// Root files read as TEXT: an app test never imports the backend (the app's CI job has no root install).
const root = (...parts: string[]) =>
  readFileSync(join(__dirname, '..', '..', '..', 'classes', ...parts), 'utf8')
const app = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8')

/** The body of `export const marketSlug = …` up to its closing `;`, quotes and spacing folded. */
function slugBody(source: string): string {
  const start = source.indexOf('export const marketSlug')
  expect(start).toBeGreaterThanOrEqual(0)
  let body = source.slice(start)
  // The app file has no semicolons: the function ends at the first blank line.
  const semi = body.indexOf(';')
  const blank = body.indexOf('\n\n')
  body = body.slice(0, semi >= 0 && (blank < 0 || semi < blank) ? semi : blank)
  // eslint uppercases the hex digits of a unicode escape; the case is not a difference.
  return body
    .replace(/"/g, "'")
    .replace(/\s+/g, '')
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex: string) => `\\u${hex.toLowerCase()}`)
}

describe('parity with classes/markettrends and classes/marketseries', () => {
  const types = root('markettrends', 'types.ts')
  it('same windows and gates', () => {
    expect(types).toContain(`MARKET_TREND_WINDOWS = [${MARKET_TREND_WINDOWS.join(', ')}] as const;`)
    expect(types).toContain(`FX_TREND_WINDOWS = [${FX_TREND_WINDOWS.join(', ')}] as const;`)
    expect(types).toContain(`TREND_HYSTERESIS_RUNS = ${TREND_HYSTERESIS_RUNS};`)
    expect(types).toContain(`TREND_MIN_DAILY_N = ${TREND_MIN_DAILY_N};`)
  })
  it('same verdicts, methods and link kinds', () => {
    expect(types).toContain('export type TrendVerdict = "sube" | "baja" | "sin-tendencia";')
    expect(types).toContain('export type TrendMethod = "mk-ar1" | "drift-nw";')
    expect(types).toContain('export type TrendVertical = "alquiler" | "venta" | "autos" | "fx";')
    for (const kind of ['barrio', 'modelo', 'cotizacion', 'evolucion'])
      expect(types).toContain(`kind: "${kind}"`)
  })
  it('same FX codes', () => {
    expect(root('markettrends', 'build.ts')).toContain(
      `const FX_ORDER = [${MARKET_TREND_FX_CODES.map(c => `"${c}"`).join(', ')}];`
    )
  })
  it('same marketSlug', () => {
    expect(slugBody(app('utils', 'marketTrends.ts'))).toBe(
      slugBody(root('marketseries', 'cohorts.ts'))
    )
  })
})

describe('marketSlug', () => {
  it('folds accents, case and spacing like the backend', () => {
    expect(marketSlug('Montevideo')).toBe('montevideo')
    expect(marketSlug('PUNTA CARRETAS')).toBe('punta-carretas')
    expect(marketSlug('  Paysandú ')).toBe('paysandu')
    expect(marketSlug('Malvín Norte')).toBe('malvin-norte')
    expect(marketSlug('---')).toBe('')
  })
})

describe('keys', () => {
  it('accepts series keys and the four FX keys only', () => {
    expect(isMarketTrendKey('alquiler|UYU|todas|any|uy')).toBe(true)
    expect(isMarketTrendKey('autos|USD|m:toyota-hilux')).toBe(true)
    expect(isMarketTrendKey('fx|USD')).toBe(true)
    expect(isMarketTrendKey('fx|ARS')).toBe(true)
    expect(isMarketTrendKey('fx|GBP')).toBe(false)
    expect(isMarketTrendKey('fx|usd')).toBe(false)
    expect(isMarketTrendKey({ $ne: null })).toBe(false)
    for (const key of Object.values(MARKET_TREND_NATIONAL_KEYS))
      expect(isMarketTrendKey(key)).toBe(true)
  })
  it('a barrio: one key per spelling, folded and deduplicated', () => {
    expect(barrioTrendKeys('Montevideo', ['Pocitos', 'POCITOS', 'Pocitos Nuevo', ''])).toEqual([
      'alquiler|UYU|todas|any|b:montevideo:pocitos',
      'alquiler|UYU|todas|any|b:montevideo:pocitos-nuevo',
    ])
    expect(barrioTrendKeys('Maldonado', ['Punta del Este'])).toEqual([
      'alquiler|UYU|todas|any|b:maldonado:punta-del-este',
    ])
    expect(barrioTrendKeys('', ['Pocitos'])).toEqual([])
  })
  it('the largest series wins', () => {
    const doc = (key: string, n: number) => ({ key, latest: { v: 1, n } })
    expect(pickLargestTrend([doc('a', 40), doc('b', 120), doc('c', 90)])?.key).toBe('b')
    expect(pickLargestTrend([doc('z', 50), doc('y', 50)])?.key).toBe('y')
    expect(pickLargestTrend([])).toBeNull()
  })
})

describe('trendLinkPath', () => {
  it('each link kind to its page', () => {
    expect(
      trendLinkPath({ kind: 'barrio', department: 'Montevideo', neighborhood: 'Punta Carretas' })
    ).toBe(rentalBarrioPath('Montevideo', 'Punta Carretas'))
    expect(
      trendLinkPath({ kind: 'barrio', department: 'Maldonado', neighborhood: 'PINARES' })
    ).toBe(rentalBarrioPath('Maldonado', 'PINARES'))
    expect(trendLinkPath({ kind: 'modelo', slug: 'toyota-hilux' })).toBe(
      '/autos-usados-uruguay/precios/toyota-hilux'
    )
    expect(trendLinkPath({ kind: 'cotizacion', code: 'USD' })).toBe('/cotizacion/dolar')
    expect(trendLinkPath({ kind: 'cotizacion', code: 'ARS' })).toBe('/cotizacion/peso-argentino')
    expect(trendLinkPath({ kind: 'evolucion', vertical: 'alquiler' })).toBe(
      '/evolucion-precio-alquileres-uruguay'
    )
    expect(trendLinkPath({ kind: 'evolucion', vertical: 'venta' })).toBe(
      '/evolucion-precio-viviendas-uruguay'
    )
    expect(trendLinkPath({ kind: 'evolucion', vertical: 'autos' })).toBe(
      '/evolucion-precio-autos-usados-uruguay'
    )
  })
})

describe('formatRate', () => {
  it('the change over the window, es-UY, no sign', () => {
    expect(formatRate(0.0123, 30)).toBe('1,2 %')
    expect(formatRate(-0.009, 60)).toBe('1,8 %')
    expect(formatRate(0, 90)).toBe('0,0 %')
    expect(formatRate(Number.NaN, 30)).toBe('0,0 %')
  })
})

const win = (over: Partial<WindowResult> = {}): WindowResult => ({
  days: 60,
  points: 58,
  verdict: 'sube',
  ratePerMonth: 0.0123,
  p: 0.001,
  q: 0.01,
  method: 'mk-ar1',
  eligible: true,
  ...over,
})
const doc = (over: Partial<MarketTrendPublicDoc> = {}): MarketTrendPublicDoc => ({
  key: 'alquiler|UYU|todas|any|b:montevideo:pocitos',
  vertical: 'alquiler',
  label: 'Alquileres en Pocitos',
  labels: null,
  dims: null,
  currency: 'UYU',
  link: { kind: 'barrio', department: 'Montevideo', neighborhood: 'Pocitos' },
  basis: 'mix-adjusted',
  updatedAt: '2026-11-29',
  dataAsOf: '2026-11-28',
  latest: { v: 32000, n: 1234 },
  windows: { '60': win() },
  primaryWindow: 60,
  regime: null,
  published: { verdict: 'sube', since: '2026-11-10', pending: null },
  ...over,
})

describe('verdictCopy', () => {
  it('a market going up', () => {
    expect(verdictCopy(doc())).toEqual({
      title: 'Suben: +1,2 % por mes (últimos 60 días)',
      detail: 'Mediana de los precios pedidos en 1.234 avisos, al 28/11/2026.',
      tone: 'up',
    })
  })
  it('a market going down', () => {
    const copy = verdictCopy(
      doc({
        windows: { '60': win({ verdict: 'baja', ratePerMonth: -0.021 }) },
        published: { verdict: 'baja', since: '2026-11-01', pending: null },
      })
    )
    expect(copy?.title).toBe('Bajan: -2,1 % por mes (últimos 60 días)')
    expect(copy?.tone).toBe('down')
  })
  it('no clear trend says so, without a rate', () => {
    const copy = verdictCopy(
      doc({
        windows: { '60': win({ verdict: 'sin-tendencia', ratePerMonth: 0.002 }) },
        published: { verdict: 'sin-tendencia', since: '2026-10-01', pending: null },
      })
    )
    expect(copy?.title).toBe('Sin tendencia clara en los últimos 60 días')
    expect(copy?.tone).toBe('flat')
  })
  it('the published verdict rules, even when today disagrees (hysteresis)', () => {
    const copy = verdictCopy(
      doc({
        windows: { '60': win({ verdict: 'baja', ratePerMonth: -0.01 }) },
        published: {
          verdict: 'sube',
          since: '2026-10-12',
          pending: { verdict: 'baja', count: 1 },
        },
      })
    )
    expect(copy?.title).toBe('Suben desde el 12/10')
    expect(copy?.detail).toContain('ya no lo confirma')
  })
  it('a rate of the right sign is not enough: today has to carry the verdict', () => {
    // Hysteresis holds "sube" while today's window is "sin tendencia" with a rate near zero (or
    // under the 0,5 %/month floor): "Suben: 0,0 % por mes" would be the wrong headline.
    for (const ratePerMonth of [0.00004, 0.003]) {
      const copy = verdictCopy(
        doc({
          windows: { '60': win({ verdict: 'sin-tendencia', ratePerMonth }) },
          published: { verdict: 'sube', since: '2026-11-10', pending: null },
        })
      )
      expect(copy?.title).toBe('Suben desde el 10/11')
      expect(copy?.detail).toContain('ya no lo confirma')
    }
  })
  it('nothing without a published verdict or with too few adverts', () => {
    expect(verdictCopy(null)).toBeNull()
    expect(verdictCopy(doc({ published: null }))).toBeNull()
    expect(
      verdictCopy(doc({ windows: { '60': win({ eligible: false, reason: 'sample' }) } }))
    ).toBeNull()
  })
  it('a malformed document renders nothing instead of throwing (models are strict: false)', () => {
    const broken = (over: Record<string, unknown>) =>
      ({ ...doc(), ...over }) as unknown as MarketTrendPublicDoc
    expect(verdictCopy(broken({ latest: undefined }))).toBeNull()
    expect(verdictCopy(broken({ latest: { v: 1 } }))).toBeNull()
    expect(verdictCopy(broken({ dataAsOf: undefined }))).toBeNull()
    expect(verdictCopy(broken({ dataAsOf: 20261128 }))).toBeNull()
    const regime = {
      d: '2026-10-12',
      rateBefore: 0.004,
      rateAfter: 0.011,
      verdictBefore: 'sin-tendencia',
      verdictAfter: 'sube',
    }
    expect(regimeCopy(broken({ dataAsOf: undefined, regime }))).toBeNull()
    expect(trendRenders(broken({ latest: undefined }))).toBe(false)
  })
  it('a quote is singular and its detail is the quote', () => {
    const fx = doc({
      key: 'fx|USD',
      vertical: 'fx',
      label: 'Dólar',
      currency: 'USD',
      link: { kind: 'cotizacion', code: 'USD' },
      basis: 'median',
      latest: { v: 40.12, n: 1 },
      windows: {
        '90': win({ days: 90, method: 'drift-nw', verdict: 'baja', ratePerMonth: -0.01 }),
      },
      primaryWindow: 90,
      published: { verdict: 'baja', since: '2026-11-01', pending: null },
      fx: { percentile1y: 85, min1y: 38.9, max1y: 44.1 },
    })
    expect(verdictCopy(fx)).toEqual({
      title: 'Baja: -1,0 % por mes (últimos 90 días)',
      detail: 'Último dato: $ 40,12 el 28/11/2026.',
      tone: 'down',
    })
    expect(fxPositionCopy(fx)).toBe(
      'Percentil 85 del último año: el 85 % de los días cotizó igual o más barato que hoy (mínimo $ 38,90, máximo $ 44,10).'
    )
    expect(methodNote(fx)).toContain('deriva con Newey-West')
    expect(fxPositionCopy(doc())).toBeNull()
    // A row missing its range (the models are `strict: false`) never prints "mínimo $ NaN".
    for (const bad of [
      { percentile1y: 85, min1y: undefined, max1y: 44.1 },
      { percentile1y: 85, min1y: 38.9, max1y: Number.NaN },
      { percentile1y: Number.POSITIVE_INFINITY, min1y: 38.9, max1y: 44.1 },
    ])
      expect(fxPositionCopy({ ...fx, fx: bad as never }), JSON.stringify(bad)).toBeNull()
    // The year percentile is drawn even before a quote has a published verdict.
    expect(trendRenders({ ...fx, published: null })).toBe(true)
    expect(trendRenders({ ...fx, published: null, fx: undefined })).toBe(false)
    expect(trendRenders(doc({ published: null }))).toBe(false)
    expect(trendRenders(null)).toBe(false)
  })
})

describe('the other lines', () => {
  const regime = (over: Record<string, unknown> = {}) => ({
    d: '2026-10-12',
    rateBefore: 0.004,
    rateAfter: 0.011,
    verdictBefore: 'sin-tendencia' as const,
    verdictAfter: 'sube' as const,
    ...over,
  })
  it('regime change, with the year only when it is not the data year', () => {
    expect(regimeCopy(doc())).toBeNull()
    expect(regimeCopy(doc({ regime: regime() }))).toBe(
      'Cambió de ritmo el 12/10: de +0,4 % a +1,1 % por mes.'
    )
    expect(regimeCopy(doc({ regime: regime({ d: '2025-12-30' }) }))).toContain('el 30/12/2025:')
  })
  it('regime change only when its new verdict is the published one', () => {
    // A "-1,1 %" under "Suben…" or "Sin tendencia clara" would read as today's rate.
    const falling = regime({ rateAfter: -0.011, verdictAfter: 'baja' })
    expect(regimeCopy(doc({ regime: falling }))).toBeNull()
    expect(
      regimeCopy(
        doc({
          regime: falling,
          published: { verdict: 'sin-tendencia', since: '2026-10-01', pending: null },
        })
      )
    ).toBeNull()
    expect(
      regimeCopy(
        doc({
          regime: falling,
          windows: { '60': win({ verdict: 'baja', ratePerMonth: -0.011 }) },
          published: { verdict: 'baja', since: '2026-10-20', pending: null },
        })
      )
    ).toBe('Cambió de ritmo el 12/10: de +0,4 % a -1,1 % por mes.')
    expect(regimeCopy(doc({ regime: falling, published: null }))).toBeNull()
  })
  it('method note names asking prices and the test', () => {
    const note = methodNote(doc())
    expect(note).toContain('precios pedidos')
    expect(note).toContain('Mann-Kendall con corrección por autocorrelación')
  })
  it('same offer, labelled as such', () => {
    expect(sameOfferCopy({ chg: -0.004, n: 120 })).toBe(
      'Misma oferta, 30 días: -0,4 % (120 avisos contra su propio precio)'
    )
    expect(sameOfferCopy({ chg: null, n: 3 })).toBeNull()
    expect(sameOfferCopy(null)).toBeNull()
  })
})

describe('the barrio block waits for the measurement window to close', () => {
  it('opens on MARKET_TRENDS_BARRIO_FROM, by Montevideo date', () => {
    expect(MARKET_TRENDS_BARRIO_FROM).toBe('2026-12-07')
    expect(barrioTrendOpen(new Date('2026-11-30T15:00:00Z'))).toBe(false)
    // 02:59 UTC on the 7th is still the 6th in Montevideo (UTC-3).
    expect(barrioTrendOpen(new Date('2026-12-07T02:59:00Z'))).toBe(false)
    expect(barrioTrendOpen(new Date('2026-12-07T03:00:00Z'))).toBe(true)
    expect(barrioTrendOpen(new Date('2027-03-01T12:00:00Z'))).toBe(true)
  })
  it('is 29 days after the experiment it protects shipped', () => {
    const ledger = JSON.parse(
      readFileSync(join(__dirname, '..', '..', '..', 'docs', 'seo', 'experiments.json'), 'utf8')
    ) as
      | { experiments?: Array<{ id: string; shippedOn: string }> }
      | Array<{ id: string; shippedOn: string }>
    const rows = Array.isArray(ledger) ? ledger : (ledger.experiments ?? [])
    const row = rows.find(r => r.id === 'fichas-alquiler-calle-precio-total-y-miga-al-barrio')
    expect(row).toBeDefined()
    const days = (Date.parse(MARKET_TRENDS_BARRIO_FROM) - Date.parse(row!.shippedOn)) / 86_400_000
    expect(days).toBeGreaterThanOrEqual(29)
  })
  it('the endpoint answers null before the day, and the page does not even ask', () => {
    const api = app('server', 'api', 'market-trends', 'barrio.get.ts')
    expect(api).toMatch(/if \(!barrioTrendOpen\(\)\) \{[\s\S]*?return \{ trend: null \}/)
    expect(api.indexOf('barrioTrendOpen()')).toBeLessThan(api.indexOf('loadRentalZoneSnapshots()'))
    const page = app('pages', 'alquiler', '[departamento]', '[barrio].vue')
    expect(page).toContain('!barrioTrendOpen()')
  })
})

describe('the seasonal caveat', () => {
  it('only dollar rents of Maldonado and Rocha, department or barrio', () => {
    for (const key of [
      'alquiler|USD|todas|any|d:maldonado',
      'alquiler|USD|apartamento|2|b:maldonado:punta-del-este',
      'alquiler|USD|todas|any|d:rocha',
      'alquiler|USD|casa|3|b:rocha:la-paloma',
    ])
      expect(isSeasonalRentalKey(key), key).toBe(true)
    for (const key of [
      'alquiler|UYU|todas|any|d:maldonado',
      'venta|USD|todas|any|d:maldonado',
      'alquiler|USD|todas|any|d:montevideo',
      'alquiler|USD|todas|any|b:montevideo:maldonado',
      'alquiler|USD|todas|any|uy',
      'fx|USD',
      null,
    ])
      expect(isSeasonalRentalKey(key), String(key)).toBe(false)
    expect(
      hasSeasonalHeadline([
        { seriesKey: 'fx|USD' },
        { seriesKey: 'alquiler|USD|todas|any|d:rocha' },
      ])
    ).toBe(true)
    expect(hasSeasonalHeadline([{ seriesKey: null }])).toBe(false)
    expect(hasSeasonalHeadline(null)).toBe(false)
  })
})

describe('the quote page', () => {
  it('the Spanish verdict block only on the Spanish locale', () => {
    const page = app('pages', 'cotizacion', '[moneda].vue')
    expect(page).toMatch(/const trendKey = computed\(\(\) =>\s*locale\.value === 'es' &&/)
    expect(page).toContain('v-if="trendRenders(trend)"')
  })
})
