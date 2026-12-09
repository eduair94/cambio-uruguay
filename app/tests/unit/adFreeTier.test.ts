import { describe, expect, it } from 'vitest'
import {
  AD_FREE_AMOUNTS,
  AD_FREE_EMPRESA_MIN,
  AD_FREE_PLAN_MIN,
  adFreeTier,
  completoUntil,
  empresaUntil,
  planForAmount,
  tierAtLeast,
} from '../../utils/adFree'

const now = new Date('2026-12-09T12:00:00Z')
const uyu = (amount: number, approvedAt: string) =>
  ({ amount, currency: 'UYU', approvedAt }) as const
const usd = (amount: number, approvedAt: string) =>
  ({ amount, currency: 'USD', approvedAt }) as const

describe('empresaUntil', () => {
  it('is null below the threshold', () => {
    expect(empresaUntil([uyu(1999, '2026-12-01T00:00:00Z')], now)).toBeNull()
    expect(empresaUntil([usd(49.99, '2026-12-01T00:00:00Z')], now)).toBeNull()
  })

  it('reaches the threshold with one donation, for twelve months from it', () => {
    expect(empresaUntil([uyu(2000, '2026-12-01T00:00:00Z')], now)?.toISOString()).toBe(
      '2027-12-01T00:00:00.000Z'
    )
  })

  it('adds donations of the same currency; the oldest of the set decides the end', () => {
    const until = empresaUntil(
      [
        uyu(800, '2026-03-10T00:00:00Z'),
        uyu(800, '2026-08-10T00:00:00Z'),
        uyu(800, '2026-11-10T00:00:00Z'),
      ],
      now
    )
    expect(until?.toISOString()).toBe('2027-03-10T00:00:00.000Z')
  })

  it('uses the newest donations first, so an old one only counts if needed', () => {
    const until = empresaUntil(
      [uyu(5000, '2026-01-05T00:00:00Z'), uyu(2000, '2026-10-01T00:00:00Z')],
      now
    )
    expect(until?.toISOString()).toBe('2027-10-01T00:00:00.000Z')
  })

  it('counts cents exactly', () => {
    expect(
      empresaUntil([usd(49.99, '2026-11-01T00:00:00Z'), usd(0.01, '2026-11-02T00:00:00Z')], now)
    ).not.toBeNull()
  })

  it('never converts pesos into dollars', () => {
    expect(
      empresaUntil([uyu(1500, '2026-11-01T00:00:00Z'), usd(40, '2026-11-01T00:00:00Z')], now)
    ).toBeNull()
  })

  it('drops donations older than twelve months', () => {
    expect(empresaUntil([uyu(2000, '2025-12-01T00:00:00Z')], now)).toBeNull()
  })

  it('ignores a donation dated in the future and bad dates', () => {
    expect(empresaUntil([uyu(2000, '2027-01-01T00:00:00Z')], now)).toBeNull()
    expect(empresaUntil([uyu(2000, 'nope')], now)).toBeNull()
  })

  it('takes the later end of the two currencies', () => {
    const until = empresaUntil(
      [uyu(2000, '2026-02-01T00:00:00Z'), usd(50, '2026-09-01T00:00:00Z')],
      now
    )
    expect(until?.toISOString()).toBe('2027-09-01T00:00:00.000Z')
  })

  it('keeps the public thresholds the owner decided', () => {
    expect(AD_FREE_EMPRESA_MIN).toEqual({ UYU: 2000, USD: 50 })
  })
})

describe('adFreeTier', () => {
  it('is none without a period', () => {
    expect(adFreeTier({ active: false }, now)).toBe('none')
  })

  it('is aporte with a period below the threshold', () => {
    expect(adFreeTier({ active: true, empresaUntil: null }, now)).toBe('aporte')
  })

  it('is empresa while the threshold holds', () => {
    expect(adFreeTier({ active: true, empresaUntil: '2027-01-01T00:00:00Z' }, now)).toBe('empresa')
    expect(adFreeTier({ active: true, empresaUntil: '2026-12-01T00:00:00Z' }, now)).toBe('aporte')
  })

  it('is completo between the Completo and the Empresa thresholds', () => {
    expect(adFreeTier({ active: true, completoUntil: '2027-01-01T00:00:00Z' }, now)).toBe(
      'completo'
    )
    expect(
      adFreeTier(
        {
          active: true,
          completoUntil: '2027-01-01T00:00:00Z',
          empresaUntil: '2027-01-01T00:00:00Z',
        },
        now
      )
    ).toBe('empresa')
  })

  it('gives a site owner empresa', () => {
    expect(adFreeTier({ active: true, complimentary: true }, now)).toBe('empresa')
  })
})

describe('plans', () => {
  // Prices are public (the offer page shows them); what they collect is never in the repo.
  it('keeps the prices the plans were published with, the cheapest being the minimum', () => {
    expect(AD_FREE_PLAN_MIN).toEqual({
      lector: { UYU: 199, USD: 5 },
      completo: { UYU: 590, USD: 15 },
      empresa: { UYU: 2000, USD: 50 },
    })
    expect(AD_FREE_AMOUNTS.mercadopago.min).toBe(AD_FREE_PLAN_MIN.lector.UYU)
    expect(AD_FREE_AMOUNTS.paypal.min).toBe(AD_FREE_PLAN_MIN.lector.USD)
  })

  it('names the plan one amount reaches', () => {
    expect(planForAmount(198, 'UYU')).toBeNull()
    expect(planForAmount(199, 'UYU')).toBe('lector')
    expect(planForAmount(589, 'UYU')).toBe('lector')
    expect(planForAmount(590, 'UYU')).toBe('completo')
    expect(planForAmount(5000, 'UYU')).toBe('empresa')
    expect(planForAmount(14.99, 'USD')).toBe('lector')
    expect(planForAmount(15, 'USD')).toBe('completo')
  })

  it('orders the tiers, each one including the ones below', () => {
    expect(tierAtLeast('empresa', 'completo')).toBe(true)
    expect(tierAtLeast('completo', 'completo')).toBe(true)
    expect(tierAtLeast('aporte', 'completo')).toBe(false)
    expect(tierAtLeast(null, 'aporte')).toBe(false)
  })

  it('adds up donations of one currency to reach Completo, never mixing pesos and dollars', () => {
    expect(completoUntil([uyu(589, '2026-12-01T00:00:00Z')], now)).toBeNull()
    expect(
      completoUntil(
        [uyu(199, '2026-11-01T00:00:00Z'), uyu(400, '2026-12-01T00:00:00Z')],
        now
      )?.toISOString()
    ).toBe('2027-11-01T00:00:00.000Z')
    expect(
      completoUntil([uyu(400, '2026-11-01T00:00:00Z'), usd(10, '2026-11-01T00:00:00Z')], now)
    ).toBeNull()
  })
})
