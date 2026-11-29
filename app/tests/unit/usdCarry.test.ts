import { describe, expect, it } from 'vitest'
import { computeCarry, growthFactor, recoveryDaysFor, tollSplit } from '~/utils/usdCarry'

const base = { usd: 5000, days: 365, annualNetPct: 5.6, buyNow: 39.45, sellNow: 41.05 }

describe('computeCarry', () => {
  it('sells at buy, grows the pesos and buys back at sell', () => {
    const r = computeCarry(base)
    expect(r.pesosStart).toBe(197250)
    expect(r.pesosEnd).toBeCloseTo(197250 * 1.056, 1)
    expect(r.interestUyu).toBeCloseTo(197250 * 0.056, 1)
    expect(r.usdEnd).toBeCloseTo((197250 * 1.056) / 41.05, 1)
    expect(r.gainUsd).toBeGreaterThan(0)
  })

  it('loses money on a short trip with the dollar still: the spread is a fixed toll', () => {
    const r = computeCarry({ ...base, days: 180 })
    expect(r.gainUsd).toBeLessThan(0)
    expect(r.recoveryDays).toBeGreaterThan(180)
  })

  it('an immediate round trip costs exactly the spread', () => {
    const r = computeCarry({ ...base, days: 0 })
    expect(r.gainUsd).toBeCloseTo(-r.spreadCostUsd, 2)
    expect(r.spreadPct).toBeCloseTo((41.05 / 39.45 - 1) * 100, 2)
  })

  it('break-even sell price zeroes the gain', () => {
    const r = computeCarry(base)
    const atBreakEven = computeCarry({ ...base, dollarMovePct: r.breakEvenMovePct })
    // breakEvenMovePct viaja redondeado a centésimas de punto: ±0,005 % de US$ 5.000.
    expect(Math.abs(atBreakEven.gainUsd)).toBeLessThan(0.5)
    // breakEvenSell viaja en centavos: ±0,005 × US$ 5.000 = ±$ 25.
    expect(Math.abs(r.breakEvenSell * base.usd - r.pesosEnd)).toBeLessThanOrEqual(25)
  })

  it('a rising dollar eats the gain, a falling one adds to it', () => {
    const still = computeCarry(base).gainUsd
    expect(computeCarry({ ...base, dollarMovePct: 3 }).gainUsd).toBeLessThan(still)
    expect(computeCarry({ ...base, dollarMovePct: -3 }).gainUsd).toBeGreaterThan(still)
  })

  it('zero dollars or zero quotes do not produce NaN', () => {
    for (const r of [
      computeCarry({ ...base, usd: 0 }),
      computeCarry({ ...base, buyNow: 0, sellNow: 0 }),
      computeCarry({ ...base, annualNetPct: Number.NaN }),
    ]) {
      for (const v of Object.values(r)) if (v !== null) expect(Number.isFinite(v)).toBe(true)
    }
  })

  it('vsKeepingUyu compares against selling the dollars on exit day instead', () => {
    const r = computeCarry({ ...base, dollarMovePct: 0 })
    expect(r.vsKeepingUyu).toBeCloseTo(r.interestUyu, 1)
  })
})

describe('helpers', () => {
  it('growthFactor compounds by calendar days', () => {
    expect(growthFactor(6, 365)).toBeCloseTo(1.06, 10)
    expect(growthFactor(6, 0)).toBe(1)
  })

  it('recoveryDaysFor is null when the fund does not yield', () => {
    expect(recoveryDaysFor(0, 39, 41)).toBeNull()
    expect(recoveryDaysFor(6, 40, 40)).toBe(0)
    expect(recoveryDaysFor(6, 39.45, 41.05)!).toBeGreaterThan(240)
  })

  it('tollSplit caps at the horizon and flags a shortfall', () => {
    expect(tollSplit(365, 265)).toEqual({ tollShare: 265 / 365, shortfall: false })
    expect(tollSplit(90, 265)).toEqual({ tollShare: 1, shortfall: true })
    expect(tollSplit(90, null)).toEqual({ tollShare: 1, shortfall: true })
  })
})
