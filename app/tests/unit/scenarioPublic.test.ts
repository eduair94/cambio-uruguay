import { describe, expect, it } from 'vitest'
import { toPublicScenario } from '../../utils/scenarioPublic'

const fan = [{ day: 1, p10: 0.99, p25: 0.995, p50: 1, p75: 1.005, p90: 1.01, extra: 'x' }]
const forecast = {
  _id: 'mongo',
  currency: 'USD',
  date: '2026-12-17',
  asOf: '2026-12-16',
  anchor: 39.8,
  horizonDates: ['2026-12-17'],
  returns: [0.001, -0.002],
  base: fan,
  mixed: fan,
  events: [
    {
      id: 'e1',
      date: '2026-12-17',
      day: 1,
      title: 'COPOM',
      probability: 0.6,
      impactPct: -0.5,
      requestedImpactPct: null,
      rationale: 'r',
      sources: [{ title: 'BCU', link: 'https://bcu.gub.uy', secret: 1 }],
      prompt: 'no sale',
    },
  ],
  rejectedEvents: [{ title: 'x', reason: 'y' }],
  impactCapPct: 1.8,
  params: { paths: 2000, block: 10, seed: 1, windowDays: 500 },
}

describe('toPublicScenario', () => {
  it('publica campo por campo y nada más', () => {
    const out = toPublicScenario(
      forecast,
      [],
      { backtest: [{ lag: 5, n: 90, coverage80: 0.81, coverage50: 0.5 }] },
      '2026-12-17'
    )!
    expect(out).not.toHaveProperty('_id')
    expect(out.base[0]).not.toHaveProperty('extra')
    expect(out.events[0]).not.toHaveProperty('prompt')
    expect(out.events[0]!.sources[0]).toEqual({ title: 'BCU', link: 'https://bcu.gub.uy' })
    expect(out.rejectedEvents).toBe(1)
    expect(out.params).toEqual({ paths: 2000, block: 10, seed: 1 })
    expect(out.calibration.backtest[0]!.coverage80).toBe(0.81)
    expect(out.calibration.live).toEqual([])
  })

  it('no sirve una proyección vieja ni una vacía', () => {
    expect(toPublicScenario(forecast, [], null, '2027-01-05')).toBeNull()
    expect(toPublicScenario(null, [], null, '2026-12-17')).toBeNull()
  })

  it('sólo trae evaluaciones con corrección', () => {
    const evaluation = {
      forecastDate: '2026-12-01',
      lag: 5,
      date: '2026-12-08',
      actual: 41,
      expected: 40,
      p10: 39.5,
      p90: 40.5,
      band: 'above-p90',
      correction: { deviationPct: 2.5, summary: 's', drivers: [], moves: [], events: [] },
    }
    const out = toPublicScenario(
      forecast,
      [evaluation, { ...evaluation, correction: null }],
      null,
      '2026-12-17'
    )!
    expect(out.corrections).toHaveLength(1)
    expect(out.corrections[0]).toMatchObject({ deviationPct: 2.5, summary: 's', band: 'above-p90' })
  })
})
