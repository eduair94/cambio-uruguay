// Las series de /historico/<casa>/<moneda>: cuáles publica la casa, sus cifras y los períodos.
//
// `/evolution` trae todos los precios de una casa intercalados (BROU: pizarra y eBROU). Cada cifra
// de la página sale de UNA serie: la que el lector eligió, o la de mostrador.
//
// PURO (sin Vue ni Nuxt), como `rateAnswer.ts`, que decide cuál es la preferida.

import { selectTypeRows, type EvolutionRow } from './rateAnswer'

const typeOf = (row: { type?: string | null }): string => String(row.type ?? '')

/** Los tipos que hay en la serie: el de mostrador primero y el resto en el orden en que aparecen. */
export function seriesTypes(rows: readonly EvolutionRow[]): string[] {
  const present = [...new Set(rows.map(typeOf))]
  if (present.length < 2) return present
  const preferred = typeOf(selectTypeRows(rows)[0]!)
  return [preferred, ...present.filter(type => type !== preferred)]
}

export interface SeriesQuote {
  type: string
  buy: number
  sell: number
  date: string
}

const isRate = (rate: unknown): rate is number =>
  typeof rate === 'number' && Number.isFinite(rate) && rate > 0

/**
 * Los OTROS precios de la casa, cada uno con su última fila, para decirlos junto al que se mira
 * (BROU: se mira la pizarra y debajo se lee el eBROU, sin tocar nada).
 *
 * Sólo los que son del MISMO día que la última fila del que se mira: un eBROU de la semana pasada
 * al lado de la pizarra de hoy se leería como de hoy. Y sólo con las dos puntas: una fila sin
 * compra o sin venta no es un precio que se pueda decir.
 */
export function otherSeriesQuotes(
  rows: readonly EvolutionRow[],
  activeType: string
): SeriesQuote[] {
  const latest = new Map<string, EvolutionRow>()
  for (const row of rows) {
    const at = Date.parse(row.date)
    if (!Number.isFinite(at)) continue
    const previous = latest.get(typeOf(row))
    if (!previous || at >= Date.parse(previous.date)) latest.set(typeOf(row), row)
  }
  const active = latest.get(activeType)
  if (!active) return []
  const day = active.date.slice(0, 10)
  return seriesTypes(rows)
    .filter(type => type !== activeType)
    .flatMap(type => {
      const row = latest.get(type)
      return row && row.date.slice(0, 10) === day && isRate(row.buy) && isRate(row.sell)
        ? [{ type, buy: row.buy, sell: row.sell, date: row.date }]
        : []
    })
}

export interface SideStats {
  min: number
  max: number
  avg: number
  current: number
  /** Variación porcentual entre la primera y la última fila de la MISMA serie. */
  change: number
}

export interface SeriesStats {
  buy: SideStats | null
  sell: SideStats | null
  count: number
  /** Primera y última fecha con datos, no las del pedido. */
  start: string
  end: string
}

function sideStats(values: readonly number[]): SideStats | null {
  const rates = values.filter(rate => Number.isFinite(rate) && rate > 0)
  if (!rates.length) return null
  const first = rates[0]!
  const current = rates[rates.length - 1]!
  return {
    min: Math.min(...rates),
    max: Math.max(...rates),
    avg: rates.reduce((sum, rate) => sum + rate, 0) / rates.length,
    current,
    change: ((current - first) / first) * 100,
  }
}

/** Las cifras de resumen de una serie ya reducida a un tipo y ordenada por fecha. */
export function seriesStats(rows: readonly EvolutionRow[]): SeriesStats | null {
  if (!rows.length) return null
  return {
    buy: sideStats(rows.map(row => row.buy)),
    sell: sideStats(rows.map(row => row.sell)),
    count: rows.length,
    start: rows[0]!.date,
    end: rows[rows.length - 1]!.date,
  }
}

// --- Períodos -----------------------------------------------------------------------------------

/** El máximo que acepta la API. La colección arranca en diciembre de 2022, así que es «Todo». */
export const ALL_MONTHS = 60
export const DEFAULT_MONTHS = 6

/** Lo que se ofrece, y lo que además se acepta en `?period=` (enlaces y preferencias guardadas). */
const OFFERED: readonly number[] = [1, DEFAULT_MONTHS, 12, ALL_MONTHS]
const ACCEPTED: readonly number[] = [...OFFERED, 3, 24]

/** El período de un `?period=` o de lo guardado en el navegador; null si no es uno válido. */
export function parsePeriod(value: unknown): number | null {
  const months = Number(value)
  return ACCEPTED.includes(months) ? months : null
}

/** Las opciones del selector. Un período viejo (3 o 24 meses) entra mientras está elegido. */
export function periodChoices(selected: number): number[] {
  return [...new Set([...OFFERED, selected])].sort((a, b) => a - b)
}

const DAY_MS = 86_400_000

/**
 * Desde cuándo hay datos, si la serie NO cubre el período pedido; null si lo cubre. Con «Todo», o en
 * una casa que se sumó hace poco, «en 60 meses» sería falso: se dice la fecha.
 */
export function partialStart(
  rows: readonly EvolutionRow[],
  months: number,
  now: Date = new Date()
): string | null {
  const first = rows[0]?.date
  if (!first) return null
  const asked = new Date(now)
  asked.setUTCMonth(asked.getUTCMonth() - months)
  return Date.parse(first) - asked.getTime() > 10 * DAY_MS ? first : null
}

/**
 * Los meses que dice la oración de respuesta. «Todo» pide 60 y la colección tiene menos: en ese caso
 * son los que hay. En los demás períodos se respeta el pedido.
 */
export function coveredMonths(
  rows: readonly EvolutionRow[],
  months: number | undefined,
  now: Date = new Date()
): number | undefined {
  const first = rows[0]?.date
  if (months !== ALL_MONTHS || !first) return months
  const days = (now.getTime() - Date.parse(first)) / DAY_MS
  return Math.min(months, Math.max(1, Math.round(days / 30.44)))
}

/** La etiqueta del eje: el día hasta tres meses, el mes hasta un año, y después con el año. */
export function axisLabel(iso: string, months: number, locale: string): string {
  const long: Intl.DateTimeFormatOptions =
    months <= 12 ? { month: 'short' } : { month: 'short', year: '2-digit' }
  const options: Intl.DateTimeFormatOptions =
    months <= 3 ? { day: 'numeric', month: 'numeric' } : long
  return (
    new Date(iso)
      .toLocaleDateString(locale, { ...options, timeZone: 'America/Montevideo' })
      // es-UY abrevia «Jul.»: en un eje, la mayúscula y el punto son ruido.
      .toLowerCase()
      .replace('.', '')
  )
}
