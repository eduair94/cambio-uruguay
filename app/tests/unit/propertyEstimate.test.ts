import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  askingVerdict,
  estimatePeriodLabel,
  isPropertyEstimateAsked,
  propertyEstimateMoney,
  propertyEstimateParams,
  estimateFromRentalAnalysis,
  propertyEstimateQueryOf,
  signedPct,
  weeksPortals,
  weeksTable,
} from '../../utils/propertyEstimate'
import {
  PROPERTY_ESTIMATE_EXAMPLES,
  PROPERTY_ESTIMATE_FAQS,
} from '../../utils/propertyEstimatePage'

it('explains the seasonal range separately and when the panel keeps an estimate', () => {
  const page = readFileSync('pages/cuanto-vale-mi-propiedad-uruguay.vue', 'utf8')
  expect(page).toContain('alquiler de todo el año y la venta')
  expect(page).toContain('mitad central')
  const data = PROPERTY_ESTIMATE_FAQS.find(faq => faq.id === 'datos')!
  expect(data.answer).toContain('Guardar en mi panel')
  expect(data.answer).toContain('dirección')
})

it('keeps the selected home before a neighborhood is chosen, without requesting a price', () => {
  const home = { department: 'Montevideo', type: 'casa', bedrooms: 1, currency: 'USD' } as const
  const link = estimateFromRentalAnalysis({ ...home, neighborhood: '' })
  expect(link).toEqual({ ...home, operation: 'rent', bedrooms: '1' })
  expect(isPropertyEstimateAsked(propertyEstimateQueryOf(link))).toBe(false)
  expect(estimateFromRentalAnalysis({ ...home, neighborhood: 'Pocitos' })).toEqual({
    ...link,
    zone: 'Pocitos',
  })
})

const asked = {
  operation: 'rent',
  department: 'Montevideo',
  zone: 'Pocitos',
  type: 'apartamento',
  bedrooms: '2',
  bathrooms: '1',
  area: '65.5',
  garage: '1',
  furnished: '1',
  asking: '35000',
  currency: 'UYU',
}

describe('the question of the estimator', () => {
  it('goes to the address and back without changing', () => {
    expect(propertyEstimateParams(propertyEstimateQueryOf(asked))).toEqual(asked)
    for (const { query } of PROPERTY_ESTIMATE_EXAMPLES) {
      expect(isPropertyEstimateAsked(propertyEstimateQueryOf(query))).toBe(true)
      expect(propertyEstimateParams(propertyEstimateQueryOf(query))).toEqual(query)
    }
  })

  it('is not one without a zone, nor with a value that is not text', () => {
    expect(isPropertyEstimateAsked(propertyEstimateQueryOf({}))).toBe(false)
    const odd = propertyEstimateQueryOf({ ...asked, zone: ['a', 'b'], department: { $gt: '' } })
    expect(isPropertyEstimateAsked(odd)).toBe(false)
  })

  it('drops what is out of range instead of sending it', () => {
    const odd = propertyEstimateQueryOf({
      ...asked,
      operation: 'x',
      type: 'castillo',
      bedrooms: 'dos',
      bathrooms: '-1',
      area: '5',
      asking: 'mucho',
      currency: 'BTC',
    })
    expect(odd).toMatchObject({
      operation: 'rent',
      type: 'apartamento',
      bedrooms: 2,
      bathrooms: null,
      area: null,
      asking: null,
      currency: 'UYU',
    })
  })

  it('answers six bedrooms as five or more, and keeps the currency somebody chose', () => {
    expect(propertyEstimateQueryOf({ ...asked, bedrooms: '6' }).bedrooms).toBe(5)
    const { asking: _, ...open } = asked
    const dollars = propertyEstimateParams(propertyEstimateQueryOf({ ...open, currency: 'USD' }))
    expect(dollars).toMatchObject({ currency: 'USD' })
    expect(propertyEstimateQueryOf(dollars).currency).toBe('USD')
    expect(
      propertyEstimateParams(propertyEstimateQueryOf({ ...open, currency: 'UYU' }))
    ).not.toHaveProperty('currency')
  })

  it('asks a season only for what changes its answer, and a sale never as furnished', () => {
    expect(
      propertyEstimateParams(propertyEstimateQueryOf({ ...asked, operation: 'season' }))
    ).toEqual({
      operation: 'season',
      department: 'Montevideo',
      zone: 'Pocitos',
      type: 'apartamento',
      bedrooms: '2',
    })
    expect(propertyEstimateQueryOf({ ...asked, operation: 'sale' }).furnished).toBe(false)
  })
})

describe('the words of the answer', () => {
  it('rounds, because an estimate is not exact to the peso', () => {
    expect(propertyEstimateMoney(874, 'rent', 'UYU', 42.6)).toMatch(/37\.200/)
    expect(propertyEstimateMoney(874, 'rent', 'USD', 42.6)).toMatch(/875/)
    expect(propertyEstimateMoney(227_833, 'sale', 'USD', 42.6)).toMatch(/228\.000/)
    expect(propertyEstimateMoney(4_825, 'season', 'USD', 42.6)).toMatch(/4\.850/)
  })

  it('says where the asking price falls', () => {
    const asking = { usd: 1, gapPct: 1.4, position: 'within' } as const
    expect(askingVerdict(asking)).toBe('Tu precio es el que se pide por una parecida.')
    expect(askingVerdict({ ...asking, gapPct: 12.3 })).toBe(
      'Tu precio está por encima de lo estimado, dentro de lo que se pide.'
    )
    expect(askingVerdict({ ...asking, gapPct: -40, position: 'below' })).toBe(
      'Tu precio está por debajo de lo estimado, fuera de lo habitual.'
    )
    expect([29.4, -8, 0].map(signedPct)).toEqual(['+29 %', '−8 %', '0 %'])
    expect(estimatePeriodLabel({ key: 'reveillon', year: 2026 })).toBe('Fin de Año 2026')
  })

  it('has one row per price and one column per portal, and never a week it does not know', () => {
    const at = (weeks: (number | null)[]) =>
      weeks.map((halfWeeks, index) => ({
        gapPct: [-10, 0, 7][index]!,
        asked: index === 2,
        halfWeeks,
      }))
    expect(
      weeksTable([
        { source: 'infocasas', at: at([7, 9, null]) },
        { source: 'casasweb', at: at([1, 5, 6]) },
      ])
    ).toEqual([
      {
        label: '10 % menos',
        asked: false,
        gapPct: -10,
        weeks: { infocasas: '7', casasweb: '1' },
      },
      {
        label: 'Lo estimado',
        asked: false,
        gapPct: 0,
        weeks: { infocasas: '9', casasweb: '5' },
      },
      {
        label: 'Tu precio',
        asked: true,
        gapPct: 7,
        weeks: { infocasas: 'Más de 26', casasweb: '6' },
      },
    ])
    expect(weeksTable([])).toEqual([])
  })
})

it('shows three portals at most, and no social network among them', () => {
  const time = ['tiktok', 'infocasas', 'mercadolibre', 'instagram', 'casasweb', 'elpais'].map(
    source => ({ source, at: [] })
  )
  expect(weeksPortals(time).map(({ source }) => source)).toEqual([
    'infocasas',
    'mercadolibre',
    'casasweb',
  ])
})
