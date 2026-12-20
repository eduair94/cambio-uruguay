import { describe, expect, it } from 'vitest'
import { projectionDatasets, projectionValues, tooltipIndex } from '../../utils/scenarioChart'

const fan = [
  { day: 1, p10: 0.99, p25: 0.995, p50: 1, p75: 1.005, p90: 1.01 },
  { day: 2, p10: 0.98, p25: 0.99, p50: 1.001, p75: 1.01, p90: 1.02 },
]

describe('projectionValues', () => {
  it('vacía sobre la historia salvo el anclaje, después el percentil en pesos', () => {
    expect(projectionValues(fan, 40, 3, 'p90')).toEqual([null, null, 40, 40.4, 40.8])
    expect(projectionValues(fan, 40, 0, 'p50')).toEqual([40, 40.04])
  })
})

describe('projectionDatasets', () => {
  const sets = projectionDatasets({
    fan,
    anchor: 40,
    histLength: 3,
    eventDays: [2],
    colors: { line: '#00f', band80: 'a', band50: 'b' },
    labels: { median: 'm', low80: 'l8', high80: 'h8', low50: 'l5', high50: 'h5', events: 'e' },
  })

  it('cada techo rellena hasta su piso, que va justo antes', () => {
    expect(sets.map(d => d.label)).toEqual(['l8', 'h8', 'l5', 'h5', 'm', 'e'])
    expect(sets[1]!.fill).toBe('-1')
    expect(sets[3]!.fill).toBe('-1')
    expect(sets[0]!.fill).toBe(false)
  })

  it('los rombos sólo en los días con evento, sobre la mediana', () => {
    expect(sets[5]!.data).toEqual([null, null, null, null, 40.04])
  })

  it('todos marcados como proyección para la leyenda y el tooltip', () => {
    expect(sets.every(d => 'cuProjection' in d)).toBe(true)
  })
})

describe('tooltipIndex', () => {
  it('devuelve el índice del primer ítem', () => {
    expect(tooltipIndex([{ dataIndex: 7 }, { dataIndex: 7 }])).toBe(7)
    expect(tooltipIndex([{ dataIndex: 0 }])).toBe(0)
  })
  it('no rompe cuando el filtro del tooltip dejó la lista vacía (CAMBIO-URUGUAY-BACKEND-3F)', () => {
    expect(tooltipIndex([])).toBeUndefined()
    expect(tooltipIndex(undefined)).toBeUndefined()
    expect(tooltipIndex([{}])).toBeUndefined()
  })
})
