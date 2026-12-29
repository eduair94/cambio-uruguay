import { describe, expect, it } from 'vitest'
import { AD_FREE_FOUNDER, AD_FREE_MONTHLY_PRICE, AD_FREE_PLAN_MIN } from '../../utils/adFree'
import {
  AD_FREE_ITEM_ID,
  AD_FREE_MONTHLY_ITEM_ID,
  AD_FREE_PROMOTION,
  adFreeItems,
  adFreeOffered,
  bumpMonthReads,
  monthlyEquivalent,
  nudgeVariant,
  promotionParams,
} from '../../utils/adFreeFunnel'

const DAY = 86_400_000
const now = Date.parse('2026-11-23T12:00:00Z')

describe('nudgeVariant', () => {
  const base = { pageViews: 5, dismissedAt: null, cardShownThisSession: false, now }

  it('shows the card from the second page with ads: a returning reader, not a search bounce', () => {
    expect(nudgeVariant(base)).toBe('card')
    expect(nudgeVariant({ ...base, pageViews: 2 })).toBe('card')
  })

  it('keeps the first page to the quiet link', () => {
    expect(nudgeVariant({ ...base, pageViews: 1 })).toBe('link')
  })

  it('shows the card once per session', () => {
    expect(nudgeVariant({ ...base, cardShownThisSession: true })).toBe('link')
  })

  it('respects a dismissal for thirty days, then asks again', () => {
    expect(nudgeVariant({ ...base, dismissedAt: now - 29 * DAY })).toBe('link')
    expect(nudgeVariant({ ...base, dismissedAt: now - 31 * DAY })).toBe('card')
  })

  it('ignores an unreadable dismissal date', () => {
    expect(nudgeVariant({ ...base, dismissedAt: Number.NaN })).toBe('card')
  })
})

describe('monthlyEquivalent', () => {
  it('spreads the twelve months, rounding pesos to whole pesos', () => {
    expect(monthlyEquivalent(400, 'UYU')).toBe('$\u00A033')
    expect(monthlyEquivalent(200, 'UYU')).toBe('$\u00A017')
  })

  it('keeps cents for dollars', () => {
    expect(monthlyEquivalent(10, 'USD')).toBe('US$\u00A00,83')
    expect(monthlyEquivalent(12, 'USD')).toBe('US$\u00A01')
  })
})

describe('GA4 ecommerce payload', () => {
  it('describes the twelve months as one item with its price', () => {
    expect(adFreeItems(400, 'UYU')).toEqual([
      {
        item_id: AD_FREE_ITEM_ID,
        item_name: 'Navegá sin anuncios (12 meses)',
        item_category: 'aporte',
        price: 400,
        quantity: 1,
      },
    ])
  })

  it.each(['lector', 'completo', 'empresa'] as const)(
    'counts a single monthly charge for %s',
    plan => {
      const amount = AD_FREE_MONTHLY_PRICE[plan].UYU
      expect(adFreeItems(amount, 'UYU', { period: 'month', plan })).toEqual([
        {
          item_id: AD_FREE_MONTHLY_ITEM_ID,
          item_name: 'Navegá sin anuncios (mensual)',
          item_category: 'aporte',
          item_category2: 'mensual',
          item_variant: plan,
          price: amount,
          quantity: 1,
        },
      ])
    }
  )

  it('keeps the annual product and the selected variant, even at identical prices', () => {
    const amount = AD_FREE_PLAN_MIN.completo.USD
    for (const plan of ['completo', 'otro'] as const) {
      expect(adFreeItems(amount, 'USD', { period: 'once', plan })[0]).toMatchObject({
        item_id: 'sin-anuncios-12-meses',
        item_category2: 'pago-unico',
        item_variant: plan,
        price: amount,
      })
    }
    expect(adFreeItems(amount, 'USD', { period: 'once', plan: null })[0]).not.toHaveProperty(
      'item_variant'
    )
  })

  it('only labels an explicit founder choice, keeping its plan, period and fractional price', () => {
    const amount = AD_FREE_FOUNDER.price.USD
    const choice = { period: 'month', plan: 'lector' } as const
    expect(adFreeItems(amount, 'USD', { ...choice, founder: true })[0]).toMatchObject({
      item_category3: 'fundador',
      item_variant: 'lector',
      price: amount,
    })
    expect(adFreeItems(amount, 'USD', choice)[0]).not.toHaveProperty('item_category3')
    const once = { ...choice, period: 'once' } as const
    const price = AD_FREE_PLAN_MIN.lector.USD
    expect(adFreeItems(price, 'USD', { ...once, founder: true })[0]).toMatchObject({
      item_id: 'sin-anuncios-24-meses',
      item_name: 'Navegá sin anuncios (24 meses)',
      item_category2: 'pago-unico',
      item_category3: 'fundador',
      price,
    })
    expect(adFreeItems(price, 'USD', once)[0]).not.toHaveProperty('item_category3')
  })

  it('never passes arbitrary order fields or unknown variants on to analytics', () => {
    const order = { period: 'month', plan: 'unexpected', uid: 'private' } as const
    // @ts-expect-error An untrusted response at runtime can break the declared contract.
    const [item] = adFreeItems(29, 'UYU', order)
    expect(item).not.toHaveProperty('item_variant')
    expect(item).not.toHaveProperty('uid')
    expect(adFreeItems(29, 'UYU', { period: 'month', plan: 'otro' })[0]).not.toHaveProperty(
      'item_variant'
    )
  })

  it('names the promotion and where it was shown, never with campaign fields', () => {
    const params = promotionParams('content-end')
    expect(params).toEqual({
      promotion_id: AD_FREE_PROMOTION.id,
      promotion_name: AD_FREE_PROMOTION.name,
      creative_slot: 'content-end',
    })
    expect(Object.keys(params).some(k => /^(?:source|medium|campaign)/.test(k))).toBe(false)
  })
})

describe('adFreeOffered', () => {
  it('offers nothing while no payment medium is configured: the page would be a dead end', () => {
    expect(adFreeOffered(undefined)).toBe(false)
    expect(adFreeOffered({ mercadopago: false, paypal: false })).toBe(false)
    expect(adFreeOffered({ mercadopago: true })).toBe(true)
    expect(adFreeOffered({ paypal: true })).toBe(true)
  })
})

describe('bumpMonthReads', () => {
  const dec = new Date(2026, 11, 9)

  it('counts the pages of this month and starts over when the month changes', () => {
    expect(bumpMonthReads(null, dec)).toEqual({ raw: '2026-12:1', count: 1 })
    expect(bumpMonthReads('2026-12:4', dec)).toEqual({ raw: '2026-12:5', count: 5 })
    expect(bumpMonthReads('2026-11:40', dec)).toEqual({ raw: '2026-12:1', count: 1 })
  })

  it('treats anything it did not write as a fresh start', () => {
    expect(bumpMonthReads('garbage', dec).count).toBe(1)
    expect(bumpMonthReads('2026-12:-3', dec).count).toBe(1)
  })
})
