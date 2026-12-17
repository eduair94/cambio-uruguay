import { describe, expect, it } from 'vitest'
import {
  bandOf,
  businessDayIndex,
  demeanedLogReturns,
  nextBusinessDays,
  scenarioFan,
  seededRandom,
} from '../../utils/scenarioFan'

/** Rendimientos normales con desvío `sigma` (Box-Muller sobre el generador con semilla). */
function normalReturns(n: number, sigma: number, seed: number): number[] {
  const random = seededRandom(seed)
  return Array.from({ length: n }, () => {
    const u = Math.max(random(), 1e-12)
    const v = random()
    return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  })
}

describe('scenarioFan', () => {
  const returns = normalReturns(500, 0.004, 7)

  it('is deterministic: same input, same fan', () => {
    const a = scenarioFan({ returns, horizon: 20, paths: 500 })
    const b = scenarioFan({ returns, horizon: 20, paths: 500 })
    expect(a).toEqual(b)
  })

  it('orders the percentiles and widens with the horizon', () => {
    const fan = scenarioFan({ returns, horizon: 60, paths: 800 })
    for (const day of fan) {
      expect(day.p10).toBeLessThanOrEqual(day.p25)
      expect(day.p25).toBeLessThanOrEqual(day.p50)
      expect(day.p50).toBeLessThanOrEqual(day.p75)
      expect(day.p75).toBeLessThanOrEqual(day.p90)
    }
    expect(fan[59]!.p90 - fan[59]!.p10).toBeGreaterThan(fan[4]!.p90 - fan[4]!.p10)
  })

  it('the base band covers about 80 % of fresh walks from the same market', () => {
    const fan = scenarioFan({ returns, horizon: 40, paths: 2000 })
    const day = fan[39]!
    let inside = 0
    const trials = 1000
    for (let t = 0; t < trials; t++) {
      const walk = normalReturns(40, 0.004, 1000 + t).reduce((a, b) => a + b, 0)
      const ratio = Math.exp(walk)
      if (ratio >= day.p10 && ratio <= day.p90) inside++
    }
    expect(inside / trials).toBeGreaterThan(0.74)
    expect(inside / trials).toBeLessThan(0.86)
  })

  it('a certain +3 % event on day 10 lifts the median from that day on, not before', () => {
    const base = scenarioFan({ returns, horizon: 20, paths: 1000 })
    const withEvent = scenarioFan({
      returns,
      horizon: 20,
      paths: 1000,
      events: [{ id: 'fed', day: 10, probability: 1, impactPct: 3 }],
    })
    expect(withEvent[8]!.p50).toBeCloseTo(base[8]!.p50, 10)
    expect(withEvent[9]!.p50 / base[9]!.p50).toBeGreaterThan(1.015)
  })

  it('removing one event leaves the draws of the others as they were', () => {
    const a = { id: 'a', day: 5, probability: 0.5, impactPct: 2 }
    const b = { id: 'b', day: 15, probability: 0.4, impactPct: -2 }
    const both = scenarioFan({ returns, horizon: 20, paths: 600, events: [a, b] })
    const onlyA = scenarioFan({ returns, horizon: 20, paths: 600, events: [a] })
    // Before b's day, the two fans are the same day by day.
    for (let d = 0; d < 14; d++) expect(both[d]).toEqual(onlyA[d])
  })

  it('ignores events outside the horizon or without probability', () => {
    const base = scenarioFan({ returns, horizon: 10, paths: 300 })
    const out = scenarioFan({
      returns,
      horizon: 10,
      paths: 300,
      events: [
        { id: 'late', day: 40, probability: 1, impactPct: 5 },
        { id: 'never', day: 3, probability: 0, impactPct: 5 },
      ],
    })
    expect(out).toEqual(base)
  })
})

describe('demeanedLogReturns', () => {
  it('removes the trend and drops impossible jumps', () => {
    const r = demeanedLogReturns([40, 40.4, 40.8, 0, 41.2, 80, 41.6])
    expect(r.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 12)
    expect(r.every(x => Math.abs(x) < 0.15)).toBe(true)
  })
})

describe('bandOf', () => {
  const day = { day: 1, p10: 0.98, p25: 0.99, p50: 1, p75: 1.01, p90: 1.02 }
  it('places a price inside its band', () => {
    expect(bandOf(0.97, day)).toBe('below-p10')
    expect(bandOf(1, day)).toBe('p25-p75')
    expect(bandOf(1.015, day)).toBe('p75-p90')
    expect(bandOf(1.05, day)).toBe('above-p90')
  })
})

describe('business days', () => {
  it('skips weekends', () => {
    // 2026-12-18 is a Friday.
    expect(nextBusinessDays('2026-12-18', 3)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23'])
  })

  it('maps an event date to its business day, a weekend one to the next', () => {
    expect(businessDayIndex('2026-12-18', '2026-12-22', 10)).toBe(2)
    expect(businessDayIndex('2026-12-18', '2026-12-19', 10)).toBe(1)
    expect(businessDayIndex('2026-12-18', '2026-12-18', 10)).toBeNull()
    expect(businessDayIndex('2026-12-18', '2027-06-01', 10)).toBeNull()
  })
})
