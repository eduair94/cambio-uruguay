import { describe, expect, it } from 'vitest'
import {
  AD_FREE_FOUNDER,
  computeAdFreeUntil,
  founderOfferState,
  isFounderAmount,
  orderMonths,
  tierUntil,
  AD_FREE_PLAN_MIN,
} from '../../utils/adFree'
import {
  FOUNDER_COUNT_SHOWN,
  founderCloseDate,
  founderCloseText,
  founderSpotsText,
  joinedAgoText,
} from '../../utils/adFreeFunnel'
import { parseCheckoutRequest } from '../../server/utils/adFreeCheckout'

const both = { mercadopago: true, paypal: true }
const ends = Date.parse(AD_FREE_FOUNDER.endsAt)
const DAY = 86_400_000

describe('founderOfferState', () => {
  it('is open before the close with spots left', () => {
    const s = founderOfferState(ends - 10 * DAY, 3)
    expect(s).toMatchObject({ open: true, taken: 3, left: AD_FREE_FOUNDER.spots - 3, daysLeft: 10 })
  })

  it('closes at the fixed date, whatever the spots', () => {
    expect(founderOfferState(ends, 0)).toMatchObject({ open: false, daysLeft: 0 })
    expect(founderOfferState(ends + DAY, 0).open).toBe(false)
  })

  it('closes when the spots are gone and never counts below zero', () => {
    expect(founderOfferState(ends - DAY, AD_FREE_FOUNDER.spots)).toMatchObject({
      open: false,
      left: 0,
    })
    expect(founderOfferState(ends - DAY, AD_FREE_FOUNDER.spots + 3).left).toBe(0)
    expect(founderOfferState(ends - DAY, Number.NaN).taken).toBe(0)
  })

  it('counts the last hours as one day left', () => {
    expect(founderOfferState(ends - 3_600_000, 0).daysLeft).toBe(1)
  })

  it('closes on 31/1 at midnight in Uruguay', () => {
    expect(AD_FREE_FOUNDER.endsAt).toBe('2027-02-01T03:00:00.000Z')
    expect(founderCloseDate(AD_FREE_FOUNDER.endsAt)).toBe('31/1')
  })
})

describe('founder price', () => {
  it('is cheaper than the normal Lector monthly price in both currencies', () => {
    expect(AD_FREE_FOUNDER.price.UYU).toBeLessThan(49)
    expect(AD_FREE_FOUNDER.price.USD).toBeLessThan(2)
    expect(isFounderAmount(29, 'UYU')).toBe(true)
    expect(isFounderAmount(1.5, 'USD')).toBe(true)
    expect(isFounderAmount(49, 'UYU')).toBe(false)
  })

  it('gives the Lector plan for its month, like any monthly charge of that plan', () => {
    const at = new Date('2026-12-20T12:00:00Z')
    const until = tierUntil(
      [{ amount: 29, currency: 'UYU', approvedAt: at, months: 1, plan: 'lector' }],
      AD_FREE_PLAN_MIN.lector,
      new Date('2027-01-05T00:00:00Z')
    )
    expect(until).not.toBeNull()
  })
})

describe('checkout with founder: true', () => {
  it('accepts the founder price, monthly, as the Lector plan', () => {
    const mp = parseCheckoutRequest(
      { provider: 'mercadopago', period: 'month', amount: 29, founder: true },
      both
    )
    expect(mp).toMatchObject({
      ok: true,
      value: { period: 'month', plan: 'lector', amount: 29, founder: true },
    })
    const pp = parseCheckoutRequest(
      { provider: 'paypal', period: 'month', amount: 1.5, founder: true },
      both
    )
    expect(pp).toMatchObject({ ok: true, value: { plan: 'lector', founder: true } })
  })

  it('refuses another amount as the founder price', () => {
    expect(
      parseCheckoutRequest(
        { provider: 'mercadopago', period: 'month', amount: 49, founder: true },
        both
      )
    ).toMatchObject({ ok: false, status: 400 })
  })

  it('refuses the founder amount without the founder flag', () => {
    expect(
      parseCheckoutRequest({ provider: 'mercadopago', period: 'month', amount: 29 }, both)
    ).toMatchObject({ ok: false, status: 400 })
  })

  it('never makes a founder of a one-off payment for a dearer plan', () => {
    for (const amount of [590, 2000]) {
      const once = parseCheckoutRequest({ provider: 'mercadopago', amount, founder: true }, both)
      expect(once).toMatchObject({ ok: true, value: { period: 'once', founder: false } })
    }
  })
})

describe('the founder offer paid once', () => {
  const once = (amount: number, founder?: boolean) =>
    parseCheckoutRequest({ provider: 'mercadopago', amount, founder }, both)

  it('takes the Lector price and any free amount below the next plan', () => {
    for (const amount of [199, 300, 589]) {
      expect(once(amount, true)).toMatchObject({ ok: true, value: { founder: true, plan: null } })
    }
    expect(once(199)).toMatchObject({ ok: true, value: { founder: false } })
  })

  it('gives 24 months, and only to a founder order', () => {
    expect(orderMonths({ period: 'once', founder: true })).toBe(24)
    expect(orderMonths({ period: 'once', founder: false })).toBe(12)
    expect(orderMonths({ period: 'month', founder: true })).toBe(1)
    const approvedAt = new Date('2026-12-30T12:00:00Z')
    const until = (months: number) => computeAdFreeUntil([{ approvedAt, months }])?.toISOString()
    expect(until(24)).toBe('2028-12-30T12:00:00.000Z')
    expect(until(12)).toBe('2027-12-30T12:00:00.000Z')
    // A stored value nobody writes never gives extra time.
    expect(until(240)).toBe('2027-12-30T12:00:00.000Z')
  })

  it('does not stretch the window that adds up to the dearer plans', () => {
    const donation = { amount: 590, currency: 'UYU' as const, months: 24 }
    const approvedAt = new Date('2026-12-30T12:00:00Z')
    const end = tierUntil([{ ...donation, approvedAt }], AD_FREE_PLAN_MIN.completo, approvedAt)
    expect(end?.toISOString()).toBe('2027-12-30T12:00:00.000Z')
  })
})

describe('founder copy', () => {
  it('prints the limit, not a near-empty counter, until enough joined', () => {
    expect(founderSpotsText({ taken: 0, left: 100, spots: 100 })).toBe('Sólo para los primeros 100')
    expect(founderSpotsText({ taken: FOUNDER_COUNT_SHOWN, left: 95, spots: 100 })).toBe(
      'Quedan 95 de 100 lugares'
    )
    expect(founderSpotsText({ taken: 99, left: 1, spots: 100 })).toBe('Queda 1 lugar de 100')
  })

  it('says how long is left in plain words', () => {
    expect(founderCloseText(1)).toBe('cierra hoy')
    expect(founderCloseText(2)).toBe('cierra mañana')
    expect(founderCloseText(12)).toBe('cierra en 12 días')
  })

  it('says when the last founder joined, and nothing without one', () => {
    const now = Date.parse('2026-12-20T12:00:00Z')
    expect(joinedAgoText(null, now)).toBeNull()
    expect(joinedAgoText('2026-12-20T11:30:00Z', now)).toBe('hace menos de una hora')
    expect(joinedAgoText('2026-12-20T09:00:00Z', now)).toBe('hace 3 horas')
    expect(joinedAgoText('2026-12-19T09:00:00Z', now)).toBe('ayer')
    expect(joinedAgoText('2026-12-16T09:00:00Z', now)).toBe('hace 4 días')
    expect(joinedAgoText('2026-12-21T09:00:00Z', now)).toBeNull()
  })
})
