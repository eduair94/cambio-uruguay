import { describe, expect, it } from 'vitest'
import type { StoredPanelRow } from '../../server/models/PropertyPanelData'
import { listingTime } from '../../server/utils/propertyPanel'

const time = { fromWeeks: 5, halfWeeks: 8, toWeeks: 13 }
const row = (over: Partial<StoredPanelRow>): StoredPanelRow =>
  ({
    id: 'rent:infocasas:1',
    page: 'apartamento-pocitos-1',
    operation: 'rent',
    url: 'https://www.infocasas.com.uy/apartamento/1',
    price: { amount: 30_000, currency: 'UYU' },
    portals: ['infocasas'],
    homeSince: '2026-12-01',
    zoneAgeDays: 45,
    late: false,
    lead: false,
    estimate: null,
    time: null,
    ...over,
  }) as StoredPanelRow

describe('the time of an advert on its own page', () => {
  it('says nothing of a home the job has not read', () => {
    expect(listingTime([], '2026-12-31')).toBeNull()
  })

  it('takes the row the zone counts and the weeks of the portal that has them', () => {
    const rows = [
      row({ id: 'rent:elpais:2', lead: true, late: true }),
      row({ id: 'rent:mercadolibre:MLU3', homeSince: '2026-12-25', time }),
    ]
    expect(listingTime(rows, '2026-12-31')).toEqual({
      id: 'rent:mercadolibre:MLU3',
      days: 30,
      zoneDays: 45,
      late: true,
      time,
    })
  })

  it('answers without weeks where no portal of the home has them', () => {
    expect(listingTime([row({})], '2026-12-31')).toMatchObject({
      id: 'rent:infocasas:1',
      time: null,
    })
  })
})
