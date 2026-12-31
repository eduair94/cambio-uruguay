import { describe, expect, it } from 'vitest'
import { agencyFilter, panelFilters } from '../../server/utils/propertyPanel'

const everywhere = { operation: null, department: null, neighborhood: null }

describe('the filter of everything an account follows', () => {
  it('an advert followed by itself is not counted again with its agency', async () => {
    const { all, shown } = await panelFilters(
      [{ id: 'rent:elpais:2', home: 'rent:infocasas:1' }],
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

  it('matches nothing when nothing is followed', async () => {
    expect((await panelFilters([], [], 10)).all).toEqual({ id: { $in: [] } })
  })
})
