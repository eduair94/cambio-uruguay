// El abanico de escenarios dibujado a continuación de la serie de un gráfico de Chart.js
// (docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md). Puro: recibe el abanico relativo
// (1 = el precio de hoy) y lo pasa a pesos desde el último precio de la serie.
import type { FanDay } from './scenarioFan'

export interface ProjectionColors {
  /** Línea de la mediana y rombos de eventos. */
  line: string
  /** Relleno de la banda del 80 %. */
  band80: string
  /** Relleno de la banda del 50 %, más oscuro. */
  band50: string
}

export interface ProjectionLabels {
  median: string
  low80: string
  high80: string
  low50: string
  high50: string
  events: string
}

/** Marca de los datasets del abanico: la leyenda HTML y el tooltip los tratan aparte. */
export type ProjectionRole = 'median' | 'band80' | 'band50' | 'events'

type Point = number | null

/**
 * Una serie de `histLength + fan.length` valores: vacía sobre la historia salvo el último día, que
 * es el anclaje (así la banda nace del último precio), y después el percentil `key` de cada día.
 */
export function projectionValues(
  fan: readonly FanDay[],
  anchor: number,
  histLength: number,
  key: keyof Omit<FanDay, 'day'>
): Point[] {
  const out: Point[] = Array.from({ length: histLength + fan.length }, () => null)
  if (histLength > 0) out[histLength - 1] = anchor
  fan.forEach((day, i) => {
    out[histLength + i] = Number((anchor * day[key]).toFixed(4))
  })
  return out
}

/** Los datasets del abanico, en el orden que necesita el relleno `'-1'` de Chart.js. */
export function projectionDatasets(input: {
  fan: readonly FanDay[]
  anchor: number
  histLength: number
  /** Días hábiles (1 = el primero del horizonte) con un evento activo. */
  eventDays: readonly number[]
  colors: ProjectionColors
  labels: ProjectionLabels
}) {
  const { fan, anchor, histLength, colors, labels } = input
  const values = (key: keyof Omit<FanDay, 'day'>) => projectionValues(fan, anchor, histLength, key)
  const edge = { borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, tension: 0.2 }
  const median = values('p50')
  const eventDays = new Set(input.eventDays)
  return [
    {
      ...edge,
      label: labels.low80,
      data: values('p10'),
      borderColor: colors.band80,
      fill: false,
      cuProjection: 'band80' as ProjectionRole,
    },
    {
      ...edge,
      label: labels.high80,
      data: values('p90'),
      borderColor: colors.band80,
      backgroundColor: colors.band80,
      fill: '-1',
      cuProjection: 'band80' as ProjectionRole,
    },
    {
      ...edge,
      label: labels.low50,
      data: values('p25'),
      borderColor: colors.band50,
      fill: false,
      cuProjection: 'band50' as ProjectionRole,
    },
    {
      ...edge,
      label: labels.high50,
      data: values('p75'),
      borderColor: colors.band50,
      backgroundColor: colors.band50,
      fill: '-1',
      cuProjection: 'band50' as ProjectionRole,
    },
    {
      ...edge,
      label: labels.median,
      data: median,
      borderColor: colors.line,
      backgroundColor: colors.line,
      borderWidth: 2,
      borderDash: [6, 4],
      fill: false,
      cuProjection: 'median' as ProjectionRole,
    },
    {
      label: labels.events,
      data: median.map((value, i) =>
        i >= histLength && eventDays.has(i - histLength + 1) ? value : null
      ),
      showLine: false,
      pointStyle: 'rectRot' as const,
      pointRadius: 7,
      pointHoverRadius: 9,
      borderColor: colors.line,
      backgroundColor: colors.line,
      fill: false,
      cuProjection: 'events' as ProjectionRole,
    },
  ]
}

/**
 * Índice del día que muestra el tooltip, o `undefined` si no queda ningún ítem.
 * El `filter` del tooltip saca de la lista los tramos de la proyección, así que
 * Chart.js puede llamar a `title`/`afterBody` con la lista vacía (CAMBIO-URUGUAY-BACKEND-3F).
 */
export function tooltipIndex(
  items: ReadonlyArray<{ dataIndex?: number } | null | undefined> | null | undefined
): number | undefined {
  const index = items?.[0]?.dataIndex
  return typeof index === 'number' ? index : undefined
}
