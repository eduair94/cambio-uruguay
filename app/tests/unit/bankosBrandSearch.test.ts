import { describe, expect, it } from 'vitest'
import {
  searchBrandsElsewhere,
  searchSuggestion,
  type BrandSearchRow,
} from '../../utils/bankosBrandSearch'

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

describe('searchSuggestion', () => {
  it('fixes a typo that matches no brand in the whole catalog', () => {
    // «farmasia» daba 0 en la lista, en el mapa y en el catálogo entero (21/12/2026).
    expect(searchSuggestion(catalog, 'farmasia')).toBe('farmacia')
    expect(searchSuggestion(catalog, 'heladria')).toBe('heladerias')
    expect(searchSuggestion(catalog, 'farmashpo')).toBe('farmashop')
    expect(searchBrandsElsewhere(catalog, 'farmasia', ['itau'])).toMatchObject({
      total: 0,
      suggestion: 'farmacia',
    })
  })

  it('keeps filler words and the words that already match', () => {
    expect(searchSuggestion(catalog, 'farmasia san roque')).toBe('farmacia san roque')
    expect(searchSuggestion(catalog, 'farmasias con descuento')).toBe('farmacias con descuento')
  })

  it('suggests nothing when the query already matches some brand', () => {
    // Con Itaú «farmashop» está vacío por la tarjeta, no por cómo se escribió.
    expect(searchSuggestion(catalog, 'farmashop')).toBeNull()
    expect(searchBrandsElsewhere(catalog, 'farmashop', ['brou', 'santander']).suggestion).toBe(
      undefined
    )
  })

  it('leaves short words and absent brands alone', () => {
    // A 4 letras cualquier marca ausente está a una de otra palabra.
    expect(searchSuggestion(catalog, 'zara')).toBeNull()
    expect(searchSuggestion(catalog, 'netflix')).toBeNull()
    expect(searchSuggestion(catalog, 'hoy')).toBeNull()
    expect(searchSuggestion(catalog, '')).toBeNull()
  })

  it('never suggests a brand without discounts', () => {
    expect(searchSuggestion(catalog, 'sin ofreta')).toBeNull()
  })

  it('suggests only a fix that finds something', () => {
    // «farmasia grido»: «grido» es una heladería, la corrección no junta las dos.
    expect(searchSuggestion(catalog, 'farmasia grido')).toBeNull()
  })
})

describe('searchBrandsElsewhere by card', () => {
  const byKind = [
    row('cecilia', 'Farmacia Santa Cecilia', [], {
      offers: [{ bankId: 'brou', credit: 0, debit: -1 }],
      locations: 2,
    }),
    row('ambas', 'Farmacia Ambas', [], {
      offers: [
        { bankId: 'brou', credit: 1, debit: 2 },
        { bankId: 'santander', credit: 3, debit: -1 },
      ],
    }),
  ]

  it('names a brand the same issuer discounts only with the other card', () => {
    // Con BROU débito la farmacia de BROU crédito no está en el mapa, y se excluía por emisor.
    const out = searchBrandsElsewhere(byKind, 'farmacia', ['brou_debit', 'itau_credit'])
    expect(out.hits.map(h => h.brandId)).toEqual(['cecilia'])
    expect(out.hits[0]!.kinds).toEqual([{ bankId: 'brou', credit: true, debit: false }])
  })

  it('drops a brand the chosen card already reaches', () => {
    expect(searchBrandsElsewhere(byKind, 'farmacia', ['brou_credit']).total).toBe(0)
  })

  it('still takes a bare issuer as the whole issuer', () => {
    expect(searchBrandsElsewhere(byKind, 'farmacia', ['brou']).total).toBe(0)
  })

  it('merges the kinds of one issuer across offers', () => {
    const [hit] = searchBrandsElsewhere(byKind, 'ambas', ['itau_credit']).hits
    expect(hit!.kinds).toEqual([
      { bankId: 'brou', credit: true, debit: true },
      { bankId: 'santander', credit: true, debit: false },
    ])
  })
})

describe('searchBrandsElsewhere con «débito» o «crédito»', () => {
  const rows = [
    row('sanroque', 'Farmacia San Roque', [], {
      offers: [
        { bankId: 'itau', credit: 0, debit: 0 },
        { bankId: 'brou', credit: 0, debit: -1 },
      ],
    }),
    row('albisu', 'Farmacia Albisu', [], { offers: [{ bankId: 'oca', credit: 0, debit: -1 }] }),
  ]

  it('sólo las marcas que descuentan con ese medio de pago', () => {
    // «farmacia débito» daba 0 (21/12/2026): «débito» se buscaba como texto.
    const out = searchBrandsElsewhere(rows, 'farmacia débito', [])
    expect(out.hits.map(h => h.brandId)).toEqual(['sanroque'])
    expect(searchBrandsElsewhere(rows, 'farmacia crédito', []).total).toBe(2)
  })

  it('con el emisor nombrado, el débito tiene que ser de ese emisor', () => {
    // San Roque descuenta con Itaú débito, pero BROU sólo con crédito.
    expect(searchBrandsElsewhere(rows, 'farmacia brou débito', []).total).toBe(0)
    expect(searchBrandsElsewhere(rows, 'farmacia itaú débito', []).total).toBe(1)
  })

  it('el emisor nombrado filtra, no se busca como texto', () => {
    // El texto de una marca no dice sus emisores: «farmacia itaú» no encontraba nada.
    expect(searchBrandsElsewhere(rows, 'farmacia itaú', []).hits.map(h => h.brandId)).toEqual([
      'sanroque',
    ])
    expect(searchBrandsElsewhere(rows, 'farmacia oca', []).hits.map(h => h.brandId)).toEqual([
      'albisu',
    ])
    // Sólo un emisor no nombra ningún comercio.
    expect(searchBrandsElsewhere(rows, 'brou débito', []).total).toBe(0)
    // Ni se «corrige»: no es un error de tipeo.
    expect(searchSuggestion(rows, 'farmacia santander')).toBeNull()
  })
})
