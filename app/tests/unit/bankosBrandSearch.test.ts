import { describe, expect, it } from 'vitest'
import { searchBrandsElsewhere, type BrandSearchRow } from '../../utils/bankosBrandSearch'

const row = (
  brandId: string,
  name: string,
  banks: string[],
  extra: Partial<BrandSearchRow> = {}
): BrandSearchRow => ({
  brandId,
  name,
  categories: ['Farmacias'],
  locations: 10,
  offers: banks.map(bankId => ({ bankId })),
  pageSlug: brandId,
  ...extra,
})

const catalog = [
  row('farmashop', 'Farmashop', ['brou', 'santander'], { locations: 105 }),
  row('sanroque', 'Farmacia San Roque', ['brou', 'itau'], { locations: 48 }),
  row('tata', 'TaTa', ['bbva', 'brou'], { categories: ['Mercados'], locations: 83 }),
  row('grido', 'Grido', ['brou'], {
    categories: ['Heladerías'],
    locations: 81,
    summary: 'Cadena de heladerías argentina',
  }),
  row('vacia', 'Farmacia Sin Oferta', []),
]

describe('searchBrandsElsewhere', () => {
  it('finds the brand the chosen cards miss, with every issuer that discounts it', () => {
    // El caso medido en producción: con Itaú, «farmashop» daba «Ningún comercio».
    const out = searchBrandsElsewhere(catalog, 'farmashop', ['itau'])
    expect(out.total).toBe(1)
    expect(out.hits[0]).toMatchObject({
      brandId: 'farmashop',
      name: 'Farmashop',
      pageSlug: 'farmashop',
      bankIds: ['brou', 'santander'],
    })
  })

  it('leaves out a brand one of the chosen issuers already discounts', () => {
    // San Roque descuenta con Itaú: si no está en el mapa, lo esconde otro filtro.
    const names = searchBrandsElsewhere(catalog, 'farmacia', ['itau']).hits.map(h => h.name)
    expect(names).toEqual(['Farmashop'])
  })

  it('matches the rubro and what the brand is, not only its name', () => {
    expect(searchBrandsElsewhere(catalog, 'helado', []).hits.map(h => h.brandId)).toEqual(['grido'])
    expect(searchBrandsElsewhere(catalog, 'argentina', []).hits.map(h => h.brandId)).toEqual([
      'grido',
    ])
  })

  it('does not match an issuer name: that is what the card picker is for', () => {
    expect(searchBrandsElsewhere(catalog, 'brou', ['itau']).total).toBe(0)
  })

  it('orders by locations and counts past the limit', () => {
    const out = searchBrandsElsewhere(catalog, 'farmacia', [], 1)
    expect(out.total).toBe(2)
    expect(out.hits.map(h => h.brandId)).toEqual(['farmashop'])
  })

  it('returns nothing for an empty query or one made only of filler and days', () => {
    expect(searchBrandsElsewhere(catalog, '', []).total).toBe(0)
    expect(searchBrandsElsewhere(catalog, '   ', []).total).toBe(0)
    expect(searchBrandsElsewhere(catalog, 'hoy', []).total).toBe(0)
    expect(searchBrandsElsewhere(catalog, 'sábado', []).total).toBe(0)
  })

  it('skips a brand with no offer at all', () => {
    expect(searchBrandsElsewhere(catalog, 'sin oferta', []).total).toBe(0)
  })
})
