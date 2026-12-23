import { describe, expect, it, vi } from 'vitest'
import type { OpportunityItem } from '../../utils/propertyOpportunities'
import {
  queryPropertyOpportunities,
  type PropertyOpportunitySnapshot,
} from '../../utils/propertyOpportunityQuery'

import {
  loadPropertyDeals,
  propertyDealMark,
  propertyDealsOf,
} from '../../server/utils/propertyDeals'
import { propertyDealRank } from '../../utils/propertyDealRank'
import { propertyDealCardMark, propertyDealMessages } from '../../utils/propertyDealText'

const loaded = vi.hoisted(() => ({ snapshot: null as unknown, fails: false }))
vi.mock('../../server/utils/propertyOpportunities', () => ({
  loadPropertyOpportunities: async () => {
    if (loaded.fails) throw new Error('mongo is away')
    return loaded.snapshot
  },
}))

const now = Date.parse('2026-12-23T12:00:00Z')

const item = (
  id: string,
  gapPct: number,
  { tier = 'standard', lastSeen = '2026-12-23', key = `home-${id}` } = {}
) =>
  ({
    subject: {
      id: `rent:infocasas:${id}`,
      listingId: `infocasas:${id}`,
      propertyKey: key,
      operation: 'rent',
      source: 'infocasas',
      url: `https://www.infocasas.com.uy/test/${id}`,
      title: 'Apartamento de prueba',
      image: null,
      sellerName: 'Publicador',
      department: 'Montevideo',
      locality: 'Montevideo',
      neighborhood: 'Cordón',
      propertyType: 'apartamento',
      bedrooms: 1,
      bathrooms: 1,
      area: { value: 50, basis: 'built' },
      price: { amount: 20000, currency: 'UYU' },
      expenses: { amount: 3000, currency: 'UYU' },
      comparisonPrice: 23000,
      lastSeen,
      publishedAt: null,
    },
    analysis: {
      pricingBasis: 'monthly_total',
      currency: 'UYU',
      median: 30000,
      q25: 28000,
      q75: 32000,
      spread: 0.133,
      gapPct,
      conservativeGapPct: gapPct - 5,
      perAreaGapPct: 20,
      distinctN: 8,
      sellersN: 4,
      sources: ['infocasas'],
      oldestLastSeen: '2026-12-22',
      newestLastSeen: '2026-12-23',
      areaBasis: 'built',
      areaMin: 45,
      areaMax: 55,
      confidence: 'limited',
      evidenceTier: tier,
      signals: ['total_price'],
    },
    comparables: [],
    cautions: ['asking_prices_only'],
  }) as unknown as OpportunityItem

const snapshot = (items: OpportunityItem[]) =>
  ({
    version: 1,
    algorithm: 'local-asking-comparables-v1',
    operation: 'rent',
    generatedAt: '2026-12-23T11:00:00Z',
    sourceReadAt: '2026-12-23T05:00:00Z',
    usdUyu: 40,
    items,
    stats: {
      input: 100,
      eligible: 80,
      analyzed: 50,
      shortlisted: items.length,
      qualified: items.length,
      excluded: {},
      risks: {},
    },
    coverage: [],
  }) as unknown as PropertyOpportunitySnapshot

/** What `$indexOfArray` answers over the expression, so the rank is checked by its effect. */
const rankOf = (row: string, best: readonly string[]) => {
  const [list, field] = propertyDealRank('$key', best).$indexOfArray as [
    { $literal: string[] },
    string,
  ]
  expect(field).toBe('$key')
  return list.$literal.indexOf(row)
}

describe('best opportunity first in the property directories', () => {
  it('opens in the order of the opportunities page: evidence first, then the larger conservative gap', () => {
    const source = snapshot([
      item('exploratory', 45, { tier: 'exploratory' }),
      item('a-small', 16),
      item('large', 31),
    ])
    const deals = propertyDealsOf(source, now)
    expect(deals.order).toEqual(['home-large', 'home-a-small', 'home-exploratory'])
    expect(
      queryPropertyOpportunities(source, {}, now).items.map(row => row.subject.propertyKey)
    ).toEqual(deals.order)
  })

  it('drops a verdict whose advert was last read too long ago', () => {
    const deals = propertyDealsOf(
      snapshot([item('old', 40, { lastSeen: '2026-11-01' }), item('now', 20)]),
      now
    )
    expect(deals.order).toEqual(['home-now'])
  })

  it('keeps the best verdict of a home advertised twice', () => {
    const deals = propertyDealsOf(
      snapshot([item('a', 20, { key: 'home' }), item('b', 30, { key: 'home' })]),
      now
    )
    expect(deals.order).toEqual(['home'])
    expect(deals.byRow.get('home')).toMatchObject({ listingId: 'infocasas:b', pct: 30, n: 8 })
  })

  it('ranks the best highest and leaves a row without a verdict below every other', () => {
    const best = ['first', 'second', 'third']
    expect(rankOf('first', best)).toBeGreaterThan(rankOf('second', best))
    expect(rankOf('second', best)).toBeGreaterThan(rankOf('third', best))
    expect(rankOf('third', best)).toBeGreaterThan(rankOf('no-verdict', best))
    expect(rankOf('no-verdict', [])).toBe(-1)
  })

  it('answers no deals, never an error, when the snapshot is missing or unreadable', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    loaded.snapshot = null
    expect((await loadPropertyDeals('rent')).order).toEqual([])
    expect(warn).not.toHaveBeenCalled()
    loaded.fails = true
    expect((await loadPropertyDeals('rent')).order).toEqual([])
    expect(warn).toHaveBeenCalledOnce()
    loaded.fails = false
    warn.mockRestore()
  })
})

describe('what the card says of the verdict', () => {
  const deal = propertyDealsOf(snapshot([item('a', 23.4)]), now).byRow.get('home-a')
  const advert = { listingId: 'infocasas:a', price: 20000, currency: 'UYU' }

  it('speaks only while the same advert asks the price the verdict was computed on', () => {
    expect(propertyDealMark(deal, [advert])).toEqual({ pct: 23.4, basis: 'total_price', n: 8 })
    expect(propertyDealMark(deal, [{ ...advert, price: 26000 }])).toBeUndefined()
    expect(propertyDealMark(deal, [{ ...advert, currency: 'USD' }])).toBeUndefined()
    expect(propertyDealMark(deal, [{ ...advert, listingId: 'infocasas:b' }])).toBeUndefined()
    expect(propertyDealMark(undefined, [advert])).toBeUndefined()
  })

  it.each(['es', 'en', 'pt'] as const)(
    'writes the gap and what it is measured on in %s',
    locale => {
      const t = (key: string, values: Record<string, unknown>) =>
        propertyDealMessages[locale][key as 'dealLine'].replace(/\{(\w+)\}/g, (_, name) =>
          String(values[name])
        )
      const [whole] = propertyDealCardMark({ pct: 23.4, basis: 'total_price', n: 8 }, t, locale)
      const [area] = propertyDealCardMark({ pct: 23.4, basis: 'price_per_m2', n: 8 }, t, locale)
      expect(whole.text).toMatch(/^23 ?% .*\b8\b/)
      expect(whole.text).not.toContain('m²')
      expect(area.text).toContain('m²')
      expect(whole.note).toBe(propertyDealMessages[locale].dealNote)
      expect(propertyDealCardMark(undefined, t, locale)).toEqual([])
    }
  )
})
