// Qué es cada comercio de /descuentos-con-tarjeta-uruguay: la mezcla de la línea (`summary`) con
// las filas de marca y la ficha pública armada campo por campo.
import { describe, expect, it } from 'vitest'
import {
  attachBrandSummaries,
  brandSummaryRecord,
  toBrandInfoPublic,
  type BrandSummary,
} from '../../utils/bankosBrandSummary'

const map = new Map<string, BrandSummary>([
  ['farma', { summary: 'Cadena de farmacias con locales en todo el país.', tags: ['farmacia'] }],
])

describe('attachBrandSummaries', () => {
  it('adds summary and tags when the brand has a record', () => {
    const [row] = attachBrandSummaries([{ brandId: 'farma', name: 'Farma', locations: 9 }], map)
    expect(row).toEqual({
      brandId: 'farma',
      name: 'Farma',
      locations: 9,
      summary: 'Cadena de farmacias con locales en todo el país.',
      tags: ['farmacia'],
    })
  })

  it('leaves summary null and tags empty when it does not', () => {
    const [row] = attachBrandSummaries([{ brandId: 'raro_1', name: 'Raro' }], map)
    expect(row.summary).toBeNull()
    expect(row.tags).toEqual([])
  })

  it('does not share the tags array with the cache', () => {
    const [row] = attachBrandSummaries([{ brandId: 'farma' }], map)
    row.tags.push('x')
    expect(map.get('farma')!.tags).toEqual(['farmacia'])
  })

  it('the compact record carries only summary and tags', () => {
    expect(brandSummaryRecord(map)).toEqual({
      farma: { summary: 'Cadena de farmacias con locales en todo el país.', tags: ['farmacia'] },
    })
  })
})

describe('toBrandInfoPublic', () => {
  const doc = {
    brandId: 'farma',
    name: 'Farma',
    status: 'ok',
    summary: ' Cadena de farmacias. ',
    description: 'Farmacias y perfumería.',
    tags: ['farmacia', 1],
    website: 'https://farma.com.uy/',
    instagram: 'http://instagram.com/farma',
    images: [
      {
        url: 'https://farma.com.uy/a.jpg',
        sourceUrl: 'https://farma.com.uy/',
        sourceName: 'Farma',
      },
      { url: 'javascript:alert(1)', sourceUrl: 'https://farma.com.uy/', sourceName: 'x' },
    ],
    address: null,
    siteDescription: '',
    sources: [{ title: 'farma.com.uy', url: 'https://farma.com.uy/' }],
    model: 'gemini',
    confidence: 'high',
    checkedAt: new Date('2026-12-01T00:00:00Z'),
  }

  it('publishes field by field, only https links, never internals', () => {
    const info = toBrandInfoPublic(doc)!
    expect(info.summary).toBe('Cadena de farmacias.')
    expect(
      toBrandInfoPublic({ ...doc, description: 'Hamburguesas y postres.. Delivery... Y más..' })!
        .description
    ).toBe('Hamburguesas y postres. Delivery... Y más.')
    expect(info.tags).toEqual(['farmacia'])
    expect(info.instagram).toBeNull()
    expect(info.images).toEqual([
      {
        url: 'https://farma.com.uy/a.jpg',
        sourceUrl: 'https://farma.com.uy/',
        sourceName: 'Farma',
      },
    ])
    expect(info.siteDescription).toBeNull()
    expect(info.checkedAt).toBe('2026-12-01T00:00:00.000Z')
    expect(info).not.toHaveProperty('model')
    expect(info).not.toHaveProperty('confidence')
    expect(info).not.toHaveProperty('status')
  })

  it('is null for anything that is not an ok record with a summary', () => {
    expect(toBrandInfoPublic(null)).toBeNull()
    expect(toBrandInfoPublic({ ...doc, status: 'not_found' })).toBeNull()
    expect(toBrandInfoPublic({ ...doc, summary: '  ' })).toBeNull()
  })
})
