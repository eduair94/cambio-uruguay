// The two parts the sale and rental pages share: the price table's rows and the questions answered
// from it. PURE module.
import type { FaqItem } from '../faqAnswers'
import {
  MARKET_BEDROOM_LABELS,
  MARKET_BEDROOM_ORDER,
  housingSeriesKey,
  marketDay,
  marketMoney,
  type MarketBedrooms,
  type MarketCurrency,
  type MarketTypeBucket,
} from '../marketSeries'
import type { LandingPriceRow, LandingPrices, SearchLanding } from './core'

type Market = 'alquiler' | 'venta'
const CURRENCY: Record<Market, MarketCurrency> = { alquiler: 'UYU', venta: 'USD' }

/** «Cuánto se pide por dormitorios» of one place (`d:salto`, `b:montevideo:pocitos`). */
export function bedroomPrices(
  market: Market,
  type: MarketTypeBucket,
  scope: string,
  noun: string
): LandingPrices {
  return {
    heading: `Cuánto se pide por ${noun}`,
    column: 'Dormitorios',
    rows: MARKET_BEDROOM_ORDER.map(bedrooms => ({
      label: MARKET_BEDROOM_LABELS[bedrooms],
      key: housingSeriesKey(market, CURRENCY[market], type, bedrooms, scope),
    })),
  }
}

/** The same homes, neighbourhood by neighbourhood. */
export function neighborhoodPrices(
  market: Market,
  type: MarketTypeBucket,
  bedrooms: MarketBedrooms,
  noun: string,
  scopes: readonly (readonly [label: string, scope: string])[]
): LandingPrices {
  return {
    heading: `Cuánto se pide en cada barrio por ${noun}`,
    column: 'Barrio',
    rows: scopes.map(([label, scope]) => ({
      label,
      key: housingSeriesKey(market, CURRENCY[market], type, bedrooms, scope),
    })),
  }
}

/** One line of `GET /api/market-series/latest`. */
export interface LandingPriceValue {
  readonly key: string
  readonly day: string
  readonly n: number
  readonly p25: number
  readonly med: number
  readonly p75: number
  /** Median asking price per m², when enough adverts say their size. */
  readonly m2: number | null
}

export type LandingPriceLine = LandingPriceRow & LandingPriceValue

/** The rows that have a price today, in the order the page declared them. */
export function landingPriceLines(
  prices: LandingPrices,
  values: readonly LandingPriceValue[]
): LandingPriceLine[] {
  const byKey = new Map(values.map(value => [value.key, value]))
  return prices.rows.flatMap(row => {
    const value = byKey.get(row.key)
    return value ? [{ ...value, label: row.label }] : []
  })
}

export const landingPriceCurrency = (key: string): MarketCurrency =>
  key.split('|')[1] as MarketCurrency

const money = (value: number, key: string) => marketMoney(value, landingPriceCurrency(key))
const count = (value: number) => value.toLocaleString('es-UY')

/** The answers a reader came for, from the same figures the table prints. */
export function landingPriceFaq(
  landing: SearchLanding,
  lines: readonly LandingPriceLine[]
): FaqItem[] {
  if (!landing.prices || !lines.length) return []
  const items: FaqItem[] = []
  const all = lines.find(line => line.key.split('|')[3] === 'any')
  if (landing.prices.column === 'Dormitorios') {
    if (all)
      items.push({
        id: 'precio-tipico',
        question: `¿Cuánto se pide por ${landing.noun}?`,
        answer: `La mitad del medio pide entre ${money(all.p25, all.key)} y ${money(all.p75, all.key)}, y la mediana es ${money(all.med, all.key)}. Sale de ${count(all.n)} avisos vigentes al ${marketDay(all.day)}: son precios pedidos, no de cierre.`,
      })
    if (all?.m2)
      items.push({
        id: 'precio-metro',
        question: '¿Cuánto es por metro cuadrado?',
        answer: `La mediana es ${money(all.m2, all.key)} por metro cuadrado, contando sólo los avisos que dicen la superficie.`,
      })
    const sized = lines.filter(line => line !== all)
    if (sized.length > 1)
      items.push({
        id: 'precio-dormitorios',
        question: '¿Cuánto cambia según los dormitorios?',
        answer: `Mediana de hoy: ${sized
          .map(line => `${line.label.toLowerCase()}, ${money(line.med, line.key)}`)
          .join('; ')}.`,
      })
    return items
  }
  const ranked = [...lines].sort((a, b) => a.med - b.med)
  const low = ranked[0]!
  const high = ranked[ranked.length - 1]!
  if (ranked.length > 2)
    items.push({
      id: 'barrio-mas-barato',
      question: '¿En qué barrio se pide menos y en cuál más?',
      answer: `De los barrios con avisos suficientes, la mediana más baja está en ${low.label} (${money(low.med, low.key)}, ${count(low.n)} avisos) y la más alta en ${high.label} (${money(high.med, high.key)}, ${count(high.n)} avisos). Es lo que se pide al ${marketDay(low.day)}, y también cambia porque en cada barrio se ofrecen tamaños distintos.`,
    })
  return items
}
