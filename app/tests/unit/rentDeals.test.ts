// The opportunities to buy and rent out (docs/app/PROPERTY_YIELD.md): the filter and its order, what
// each one says, and that the page explains the limits the job applies.
import { describe, expect, it } from 'vitest'
import { DEAL_POLICY } from '../../../classes/propertyyield/deals'
import { NET_ASSUMPTIONS } from '../../../classes/propertyyield/net'
import { storedComparables } from '../../server/utils/rentComparables'
import { RENTAL_DEAL_WARNINGS, type PropertySaleRentability } from '../../utils/propertyRentability'
import {
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
  propertySalesWithRent,
  propertySalesWithRentDeal,
} from '../../utils/propertySales'
import {
  propertySalesClosedRaw,
  propertySalesSort,
  propertySalesStages,
} from '../../utils/propertySalesQuery'
import { propertySalesMessages } from '../../utils/propertySalesMessages'
import { rentalDealMarks, rentalDealTexts } from '../../utils/rentalDealText'
import { RENT_DEALS_DISCARDED, RENT_DEALS_STEPS } from '../../utils/rentDealsFaq'

const search = (input: Record<string, unknown>) => normalizePropertySalesQuery(input)
const matchOf = (input: Record<string, unknown>) =>
  propertySalesStages(search(input), 40)[0]!.$match as Record<string, unknown>

describe('the filter and its order', () => {
  it('lists only the opportunities, best first', () => {
    const query = search({ rentDeal: '1' })
    expect(query).toMatchObject({ rentDeal: true, sort: 'rent_deal' })
    expect(matchOf({ rentDeal: '1' })['rentability.deal.score']).toEqual({ $type: 'number' })
    expect(matchOf({})).not.toHaveProperty('rentability.deal.score')
    expect(propertySalesSort(query)).toEqual({ 'rentability.deal.score': -1, key: 1 })
  })

  it('choosing the order asks for the opportunities, and the address says it once', () => {
    const query = search({ sort: 'rent_deal' })
    expect(query.rentDeal).toBe(true)
    expect(propertySalesQueryToParams(query)).toEqual({ rentDeal: '1' })
    expect(propertySalesQueryToParams(search({ rentDeal: '1', sort: 'price_asc' }))).toEqual({
      rentDeal: '1',
      sort: 'price_asc',
    })
    // The directory's own first order is written when it is not the one the filter opens with.
    expect(propertySalesQueryToParams(search({ rentDeal: '1', sort: 'opportunity' }))).toEqual({
      rentDeal: '1',
      sort: 'opportunity',
    })
  })

  it('turned off leaves nothing that turns it on again', () => {
    const on = propertySalesWithRentDeal(search({ department: 'Salto', page: 3 }), true)
    expect(on).toMatchObject({ rentDeal: true, sort: 'rent_deal', page: 1, department: 'Salto' })
    const off = propertySalesWithRentDeal(on, false)
    expect(propertySalesQueryToParams(off)).toEqual({ department: 'Salto' })
    const cheapest = propertySalesWithRentDeal({ ...on, sort: 'price_asc' }, false)
    expect(cheapest.sort).toBe('price_asc')
  })

  it('keeps its order when a rent is also chosen', () => {
    expect(propertySalesWithRent(search({ rentDeal: '1' }), 'annual')).toMatchObject({
      rent: 'annual',
      rentDeal: true,
      sort: 'rent_deal',
    })
  })

  it('is not offered over what is no longer on sale', () => {
    expect(propertySalesClosedRaw({ rentDeal: '1', sort: 'rent_deal', type: 'casa' })).toEqual({
      type: 'casa',
    })
  })
})

const estimate: PropertySaleRentability = {
  priceUsd: 120_000,
  usdUyu: 40,
  annual: {
    rentUsd: 760,
    lowUsd: 640,
    highUsd: 900,
    n: 40,
    scope: 'barrio',
    errorPct: 9.1,
    declaredRentUsd: null,
    summerMarket: false,
    grossPct: 7.6,
    netPct: 5.4,
  },
  season: null,
  pricePosition: null,
  deal: {
    score: 4.4,
    rentUsd: 640,
    basis: 'lowest',
    zonePct: 3.8,
    zoneN: 52,
    zoneScope: 'barrio',
    priceGapPct: 14,
    warnings: ['expenses_unknown', 'wants_updating'],
  },
}
const home = { neighborhood: 'Cordón', department: 'Montevideo' }
const t = (key: string, values: Record<string, unknown> = {}) => {
  const message = (propertySalesMessages.es as Record<string, string>)[key]
  if (!message) throw new Error(`no message ${key}`)
  return message.replace(/\{(\w+)\}/g, (_, name) => String(values[name]))
}
const textsOf = (deal: Partial<NonNullable<PropertySaleRentability['deal']>> = {}) =>
  rentalDealTexts({ ...estimate, deal: { ...estimate.deal!, ...deal } }, home, t, 'es')!

describe('what an opportunity says', () => {
  it('shows the rent it counts, where it comes from and the usual of the zone', () => {
    const texts = textsOf()
    expect(texts.pct).toBe('4,4 %')
    expect(texts.income).toContain('640')
    expect(texts.basis).toMatch(/640.*900/)
    expect(texts.zone).toBe('Lo usual en Cordón es 3,8 % neto.')
    expect(texts.price).toContain('14 % menos')
  })

  it('says it when the tenant sets the rent, the zone is the department or the price is not lower', () => {
    expect(textsOf({ basis: 'declared' }).basis).toContain('inquilino')
    expect(textsOf({ zoneScope: 'departamento' }).zone).toContain('Montevideo')
    expect(textsOf({ priceGapPct: -2 }).price).toContain('lo mismo')
    expect(textsOf({ priceGapPct: -9 }).price).toContain('9 % más')
  })

  it('has nothing to say without an opportunity', () => {
    expect(rentalDealTexts({ ...estimate, deal: null }, home, t, 'es')).toBeNull()
    expect(rentalDealTexts(null, home, t, 'es')).toBeNull()
    expect(rentalDealMarks(null, true, t)).toEqual([])
  })

  it('marks the card once in any list, and with its warnings where the figures are in view', () => {
    expect(rentalDealMarks(textsOf(), false, t).map(mark => mark.id)).toEqual(['rental-deal'])
    // The card says on its own that the common expenses are missing.
    expect(rentalDealMarks(textsOf(), true, t).map(mark => mark.id)).toEqual([
      'rental-deal-wants_updating',
    ])
  })

  it('has every warning written in the three languages', () => {
    for (const messages of Object.values(propertySalesMessages) as Record<string, string>[])
      for (const id of RENTAL_DEAL_WARNINGS) {
        expect(messages[`warn_${id}`], id).toBeTruthy()
        expect(messages[`warn_${id}_note`], id).toBeTruthy()
      }
  })
})

describe('the adverts behind the estimate', () => {
  it('reads the stored pairs and nothing else', () => {
    const comparables = [
      { key: 'casa-en-cordon-de-prueba', usd: 700, seller: 'x' },
      { key: 'casa-en-cordon-sin-precio', usd: 'x' },
      { key: { $ne: '' }, usd: 700 },
      null,
    ]
    expect(storedComparables({ rentability: { annual: { comparables } } })).toEqual([
      { key: 'casa-en-cordon-de-prueba', usd: 700 },
    ])
    expect(storedComparables(null)).toEqual([])
    expect(storedComparables({ rentability: { annual: null } })).toEqual([])
  })
})

describe('the page explains the rule the job applies', () => {
  const page = [...RENT_DEALS_STEPS, ...RENT_DEALS_DISCARDED].join('\n')
  it('with the same limits', () => {
    expect(page).toContain(`menos de ${DEAL_POLICY.minimumComparables} alquileres parecidos`)
    expect(page).toContain(`más de ${DEAL_POLICY.impossibleGapPct} % menos`)
    expect(page).toContain(`en ${DEAL_POLICY.staleDays} días`)
  })
  it('and the same costs', () => {
    expect(NET_ASSUMPTIONS.vacancyMonths).toBe(1)
    expect(NET_ASSUMPTIONS.summerMarketVacancyMonths).toBe(2)
    expect(page).toContain('un mes vacía por año (dos en zonas de temporada)')
    for (const share of [
      NET_ASSUMPTIONS.maintenancePct,
      NET_ASSUMPTIONS.withholdingRate * 100,
      NET_ASSUMPTIONS.purchaseCostsPct,
    ])
      expect(page).toContain(`${share.toLocaleString('es-UY')} %`)
  })
})
