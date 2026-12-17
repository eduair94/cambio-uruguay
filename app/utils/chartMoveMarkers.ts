export interface MarkerStyle {
  pointRadius: number[]
  pointBackgroundColor: string[]
  pointBorderColor: string[]
  pointBorderWidth: number[]
}

const UP_COLOR = '#16c784'
const DOWN_COLOR = '#ea3943'

/** The marker colors, for an HTML legend that has to match what the canvas draws. */
export const MOVE_COLORS = { up: UP_COLOR, down: DOWN_COLOR } as const

const dayKey = (d: string) => d.slice(0, 10)

/**
 * Per-index chart.js point styling: highlights the dates that match a notable
 * move (colored by direction), leaving every other point at the dataset's
 * existing default radius/color. Matches by calendar day so a full ISO
 * datetime chart date still lines up with a plain YYYY-MM-DD move date.
 */
export function markPoints(
  dates: string[],
  moves: { date: string; direction: 'up' | 'down' | 'flat' }[],
  defaultColor: string,
  defaultRadius = 3,
  highlightRadius = 6,
  /** The move the reader picked: drawn larger, with a ring, so it stands out from the rest. */
  selectedDay: string | null = null,
  ringColor = '#ffffff'
): MarkerStyle {
  const moveByDay = new Map(moves.map(m => [dayKey(m.date), m.direction]))
  const selected = selectedDay ? dayKey(selectedDay) : null
  const pointRadius: number[] = []
  const pointBackgroundColor: string[] = []
  const pointBorderColor: string[] = []
  const pointBorderWidth: number[] = []
  for (const date of dates) {
    const direction = moveByDay.get(dayKey(date))
    if (direction === undefined) {
      pointRadius.push(defaultRadius)
      pointBackgroundColor.push(defaultColor)
      pointBorderColor.push(defaultColor)
      pointBorderWidth.push(1)
      continue
    }
    const color = direction === 'up' ? UP_COLOR : direction === 'down' ? DOWN_COLOR : defaultColor
    const isSelected = selected !== null && dayKey(date) === selected
    pointRadius.push(isSelected ? highlightRadius + 3 : highlightRadius)
    pointBackgroundColor.push(color)
    pointBorderColor.push(isSelected ? ringColor : color)
    pointBorderWidth.push(isSelected ? 3 : 1)
  }
  return { pointRadius, pointBackgroundColor, pointBorderColor, pointBorderWidth }
}

/**
 * The marked point closest to where the reader clicked or tapped, measured along the x axis only.
 *
 * A move marker is a 5 px dot on a line of hundreds of days: asking a finger (or a mouse) to land on
 * it exactly is what made them "hard to click". Instead the click snaps to the nearest marker within
 * `maxDistancePx`, and anything farther away is not a pick (`null`), so clicking a quiet stretch of
 * the line never selects a move several weeks away.
 *
 * `pixelOf` maps a data index to its x pixel (Chart.js: `chart.scales.x.getPixelForValue(index)`);
 * markers outside `[left, right]` (scrolled off by zoom) are ignored.
 */
export function nearestMarkedIndex(
  markedIndices: readonly number[],
  pixelOf: (index: number) => number,
  clickX: number,
  bounds: { left: number; right: number },
  maxDistancePx = 28
): number | null {
  let best: number | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const index of markedIndices) {
    const px = pixelOf(index)
    if (!Number.isFinite(px) || px < bounds.left - 1 || px > bounds.right + 1) continue
    const distance = Math.abs(px - clickX)
    if (distance <= maxDistancePx && distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  }
  return best
}

/**
 * The index window to zoom into so a picked day sits in the middle with `span` days around it,
 * clamped to the data. `null` when the series is already short enough to show whole.
 */
export function focusWindow(
  index: number,
  length: number,
  span = 90
): { min: number; max: number } | null {
  if (length <= span) return null
  const half = Math.floor(span / 2)
  const min = Math.max(0, Math.min(index - half, length - 1 - span))
  return { min, max: Math.min(length - 1, min + span) }
}
