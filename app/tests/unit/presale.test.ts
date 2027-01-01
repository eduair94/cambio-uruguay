import { describe, expect, it } from 'vitest'
import { DEAL_POLICY } from '../../../classes/propertyyield/deals'
import { PRESALE_POLICY } from '../../../classes/propertyyield/presale'
import {
  PRESALE_FAR_BELOW_PCT,
  presaleMessages,
  presaleMonths,
  presaleTexts,
  publicPresale,
  publicPresaleSummary,
} from '../../utils/presale'
import { PRESALE_FAQ, PRESALE_LEFT_OUT, PRESALE_STEPS } from '../../utils/presaleFaq'
import {
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
  propertySalesWithPresale,
  propertySalesWithRent,
  propertySalesWithRentDeal,
} from '../../utils/propertySales'
import {
  propertySalesClosedRaw,
  propertySalesSort,
  propertySalesStages,
} from '../../utils/propertySalesQuery'

const search = (raw: Record<string, unknown>) => normalizePropertySalesQuery(raw)
const stored = {
  version: 1,
  deliveryOn: '2028-06',
  costPct: 5,
  promoted: true,
  totalUsd: 105_000,
  finished: {
    usd: 120_000,
    lowUsd: 100_000,
    highUsd: 140_000,
    n: 30,
    scope: 'barrio',
    gapPct: -12.5,
  },
  rent: {
    ...{ usd: 600, lowUsd: 500, highUsd: 700, n: 30, scope: 'barrio', summerMarket: false },
    ...{ grossPct: 6.86, netPct: 4.6, decadePct: 3.9 },
  },
  secret: 'x',
}

describe('the search', () => {
  it('opens by the difference with a finished one, and the address says only the filter', () => {
    const query = search({ presale: '1' })
    expect(query).toMatchObject({ presale: true, sort: 'presale_gap' })
    expect(propertySalesQueryToParams(query)).toEqual({ presale: '1' })
    expect(propertySalesQueryToParams(search({ sort: 'presale_net' }))).toEqual({
      presale: '1',
      sort: 'presale_net',
    })
  })
  it('never mixes with what is measured on finished homes', () => {
    expect(search({ presale: '1', rentDeal: '1', rent: 'annual', minYield: '5' })).toMatchObject({
      ...{ presale: true, rentDeal: false, rent: '', minYield: null, sort: 'presale_gap' },
    })
    for (const sort of ['rent_deal', 'opportunity', 'yield_desc', 'january_desc'])
      expect(search({ presale: '1', sort }).sort, sort).toBe('presale_gap')
    expect(search({ presale: '1', sort: 'price_asc' }).sort).toBe('price_asc')
    const query = search({ presale: '1', department: 'Salto', page: '3' })
    expect(propertySalesWithRentDeal(query, true)).toMatchObject({
      presale: false,
      rentDeal: true,
      sort: 'rent_deal',
    })
    expect(propertySalesWithRent(query, 'annual')).toMatchObject({
      presale: false,
      rent: 'annual',
      sort: 'yield_desc',
    })
    expect(propertySalesWithPresale(query, false)).toMatchObject({
      presale: false,
      sort: 'opportunity',
      department: 'Salto',
      page: 1,
    })
    expect(propertySalesWithPresale(search({ rentDeal: '1' }), true)).toMatchObject({
      rentDeal: false,
      sort: 'presale_gap',
    })
  })
  it('puts what has no figure at the end, going up', () => {
    const query = search({ presale: '1' })
    const stages = JSON.stringify(propertySalesStages(query, 40))
    expect(stages).toContain('"presale.totalUsd":{"$type":"number"}')
    expect(stages).toContain('{"$ifNull":["$presale.finished.gapPct",1000]}')
    expect(propertySalesSort(search({ sort: 'presale_net' }))).toEqual({ _presaleNet: -1, key: 1 })
    // What asks far too little does not lead the list.
    expect(stages).toContain(`["$presale.finished.gapPct",${-PRESALE_FAR_BELOW_PCT}]}]},500,`)
    expect(propertySalesSort(query)).toEqual({ _presaleGap: 1, key: 1 })
    expect(JSON.stringify(propertySalesStages(search({}), 40))).not.toContain('resale')
  })
  it('is of what is on offer today', () => {
    expect(propertySalesClosedRaw({ presale: '1', sort: 'presale_gap', type: 'casa' })).toEqual({
      type: 'casa',
    })
  })
})

describe('what leaves the server', () => {
  it('is rebuilt field by field', () => {
    const presale = publicPresale(stored)!
    expect(presale).toMatchObject({
      deliveryOn: '2028-06',
      costPct: 5,
      finished: { gapPct: -12.5 },
      rent: { decadePct: 3.9 },
    })
    expect(JSON.stringify(presale)).not.toMatch(/secret|scope/)
  })
  it('drops what is malformed, never guesses it', () => {
    expect(publicPresale(null)).toBeNull()
    expect(publicPresale({ ...stored, version: 2 })).toBeNull()
    expect(
      publicPresale({
        ...stored,
        deliveryOn: '2028-13',
        costPct: 60,
        finished: { usd: 1 },
        rent: null,
      })
    ).toMatchObject({
      ...{ deliveryOn: null, costPct: null, finished: null, rent: null },
    })
  })
  it('keeps the zones that have figures', () => {
    const zone = {
      department: 'Montevideo',
      neighborhood: 'Cordón',
      homes: 9,
      gapPct: 0,
      netPct: 3.7,
      m2Usd: 3_300,
    }
    const summary = publicPresaleSummary({
      ...zone,
      adverts: 12,
      priceErrorPct: 15.4,
      zones: [zone, { homes: 3 }],
    })!
    expect(summary).toMatchObject({
      homes: 9,
      adverts: 12,
      gapPct: 0,
      zones: [{ neighborhood: 'Cordón' }],
    })
    expect(summary.zones).toHaveLength(1)
    expect(publicPresaleSummary({})).toBeNull()
  })
})

it('pone los meses vencidos detrás de las próximas entregas desde medianoche en Uruguay', () => {
  const query = search({ sort: 'presale_soon' })
  const order = (at: string) => JSON.stringify(propertySalesStages(query, 40, Date.parse(at)))
  for (const [at, month] of [
    ['2027-01-01T02:59:59Z', '2026-12'],
    ['2027-01-01T03:00:00Z', '2027-01'],
  ] as const) {
    expect(order(at)).toContain(
      JSON.stringify({
        $cond: [{ $gte: ['$presale.deliveryOn', month] }, '$presale.deliveryOn', '9999'],
      })
    )
  }
})

describe('the words', () => {
  const t = (key: string, values: Record<string, unknown> = {}) =>
    String(presaleMessages.es[key as keyof typeof presaleMessages.es]).replace(
      /\{(\w+)\}/g,
      (_, name) => String(values[name])
    )
  const plain = (value: unknown) => JSON.stringify(value).replaceAll('\u00A0', ' ')
  it('says the difference, the date and the cost the advert gives', () => {
    const texts = plain(presaleTexts(publicPresale(stored), t, 'es'))
    for (const said of [
      '13 % menos',
      'que una terminada parecida',
      'jun',
      '2028',
      'Con gastos de ocupación: US$ 105.000.',
      '4,6 % neto al año',
      '3,9 % anual en promedio durante los primeros diez años',
    ])
      expect(texts).toContain(said)
  })
  it('identifies the average annual return in each language', () => {
    expect(presaleMessages.en.presaleWait).toContain('per year')
    expect(presaleMessages.pt.presaleWait).toContain('ao ano')
  })
  it('says what the advert leaves out', () => {
    const texts = presaleTexts(
      publicPresale({ ...stored, deliveryOn: null, costPct: null, finished: null, rent: null }),
      t,
      'es'
    )!
    expect(texts).toMatchObject({
      gap: 'Sin comparar',
      gapLabel: '',
      delivery: 'Sin fecha',
      rent: '',
      far: false,
    })
    expect(texts.total).toContain('que el aviso no dice')
  })
  it('has the same messages in the three languages', () => {
    const names = Object.keys(presaleMessages.es)
    expect(Object.keys(presaleMessages.en)).toEqual(names)
    expect(Object.keys(presaleMessages.pt)).toEqual(names)
  })
  it('counts the months to the delivery', () => {
    expect(presaleMonths('2028-06', new Date('2026-12-31T12:00:00'))).toBe(18)
    expect(presaleMonths('2026-10', new Date('2026-12-31T12:00:00'))).toBe(0)
  })
  it('explains the limits the job uses', () => {
    const page = [
      ...PRESALE_STEPS,
      ...PRESALE_LEFT_OUT,
      ...PRESALE_FAQ.map(({ answer }) => answer),
    ].join('\n')
    expect(page).toContain(`${PRESALE_POLICY.usualCostPct} %`)
    expect(page).toContain(`menos de ${DEAL_POLICY.minimumComparables} parecidos`)
    expect(page).toContain(`más de ${PRESALE_POLICY.impossibleGapPct} %`)
    expect(PRESALE_POLICY.years).toBe(10)
    expect(PRESALE_FAR_BELOW_PCT).toBe(DEAL_POLICY.farBelowGapPct)
  })
})
