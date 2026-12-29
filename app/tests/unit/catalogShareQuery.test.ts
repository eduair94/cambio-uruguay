import { describe, expect, it } from 'vitest'
import {
  catalogQueryWithFilters,
  CHAIR_SHARE_QUERY_KEYS,
  chairFiltersFromQuery,
  chairFiltersToQuery,
} from '../../utils/catalogShareQuery'
import { normalizeSharePath } from '../../utils/sharedLinks'

describe('catalog sharing round trips', () => {
  it('restores all chair filters and sorting exactly from a public share URL', () => {
    const filters = {
      query: 'lumbar',
      category: 'ergonomic' as const,
      brand: 'Steelcase',
      maxPrice: 15000,
      condition: 'used' as const,
      minStars: 4.5,
      sort: 'price-asc' as const,
    }
    const path = normalizeSharePath(
      '/sillas-escritorio-uruguay/precios?' + new URLSearchParams(chairFiltersToQuery(filters))
    )!
    expect(
      chairFiltersFromQuery(
        Object.fromEntries(new URL(path, 'https://cambio-uruguay.com').searchParams)
      )
    ).toEqual(filters)
  })

  it('omits default choices and rejects malformed or excessive prices', () => {
    expect(chairFiltersToQuery(chairFiltersFromQuery({}))).toEqual({})
    for (const precioMax of ['-1', 'Infinity', 'NaN', '1000001', '4e2', '']) {
      expect(chairFiltersFromQuery({ precioMax }).maxPrice).toBeNull()
    }
    expect(
      chairFiltersFromQuery({ categoria: 'other', rating: '5.5', condicion: 'wrong', orden: 'bad' })
    ).toMatchObject({ category: 'all', minStars: 0, condition: 'all', sort: 'relevance' })
  })

  it('replaces only owned parameters and preserves unrelated/repeated values', () => {
    expect(
      catalogQueryWithFilters(
        '?utm_source=chat&extra=a&extra=b&marca=lg&precioMax=100',
        ['marca', 'precioMax'],
        { marca: 'samsung' }
      )
    ).toBe('utm_source=chat&extra=a&extra=b&marca=samsung')
    expect(catalogQueryWithFilters('?q=old&rating=3&camp=abc', CHAIR_SHARE_QUERY_KEYS, {})).toBe(
      'camp=abc'
    )
  })
})
