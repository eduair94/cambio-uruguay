import { describe, expect, it } from 'vitest'
import { agencyFilter, panelFilters, viewFilter } from '../../server/utils/propertyPanel'

const everywhere = { operation: null, department: null, neighborhood: null }

describe('the filter of everything an account follows', () => {
  it('an advert followed by itself is not counted again with its agency', async () => {
    const { all, shown } = await panelFilters(
      [{ id: 'rent:elpais:2', home: 'rent:infocasas:1', agencyId: 'infocasas:91' }],
      [agencyFilter('infocasas:91', { ...everywhere, operation: 'rent' })],
      null
    )
    expect(all).toEqual({
      $or: [
        { id: { $in: ['rent:elpais:2'] } },
        {
          agencyId: 'infocasas:91',
          lead: true,
          operation: 'rent',
          home: { $nin: ['rent:infocasas:1'] },
        },
      ],
    })
    expect(shown).toEqual(all)
  })

  it('keeps the same home offered by another agency: it is the competition', async () => {
    const other = agencyFilter('infocasas:7', everywhere)
    const { all } = await panelFilters(
      [{ id: 'sale:infocasas:1', home: 'sale:infocasas:1', agencyId: 'infocasas:91' }],
      [other],
      null
    )
    expect(all).toEqual({ $or: [{ id: { $in: ['sale:infocasas:1'] } }, other] })
  })

  it('matches nothing when nothing is followed', async () => {
    expect((await panelFilters([], [], 10)).all).toEqual({ id: { $in: [] } })
  })
})

it('the list to look at first is dear, comparable and late', () => {
  const query = {
    operation: '',
    zone: '',
    state: 'first',
    agency: '',
    sort: 'gap',
    page: 1,
  } as const
  expect(viewFilter(query, [])).toEqual({
    $and: [{ $or: [{ late: true, 'estimate.gapPct': { $gte: 15, $lte: 60 } }] }],
  })
})
