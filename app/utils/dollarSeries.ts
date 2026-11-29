import type { SeriesPoint } from './rateStats'

/**
 * Cuántos meses de cotización pide `useDollarTrend()` al backend (`periodMonths`
 * de `get_currency_evolution`). Vive acá, y no suelto en el composable, porque la
 * copia de `/dolar/records` NOMBRA este número: hasta el 2026-11-29 la página
 * publicaba «Máximo histórico» / «All-time high» sobre esta ventana de seis
 * meses, que es una afirmación que la serie no puede sostener — el máximo real
 * del dólar en Uruguay está muy por encima de cualquier cosa que entre en medio
 * año. `tests/unit/dolarRecordsWindow.test.ts` ata las tres copias a esta
 * constante, así que mover la ventana sin mover el texto pone CI en rojo.
 */
export const DOLLAR_TREND_PERIOD_MONTHS = 6

interface RawPoint {
  date?: string
  buy?: number
  sell?: number
}

/** Normalize evolution points into a clean, date-sorted {date,value} series. */
export function toSeries(
  points: RawPoint[] | undefined,
  kind: 'sell' | 'buy' | 'mid' = 'sell'
): SeriesPoint[] {
  if (!Array.isArray(points)) return []
  const out: SeriesPoint[] = []
  for (const p of points) {
    if (!p || !p.date) continue
    const buy = typeof p.buy === 'number' ? p.buy : null
    const sell = typeof p.sell === 'number' ? p.sell : null
    let value: number | null
    if (kind === 'sell') value = sell ?? buy
    else if (kind === 'buy') value = buy ?? sell
    else value = buy !== null && sell !== null ? (buy + sell) / 2 : (sell ?? buy)
    if (value === null || !Number.isFinite(value) || value <= 0) continue
    out.push({ date: p.date, value })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}
