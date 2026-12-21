import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { encodePath } from 'ufo'
import {
  BANKOS_LOCATION_ID_RE,
  bankosLocationPath,
  bestPercent,
  daysLabel,
  directionsUrl,
  instagramUrl,
  issuerRows,
  issuersWithKinds,
  nearbyOtherBrands,
  rowsForCards,
  safeExternalUrl,
  sanitizeBrandInfo,
  shortAddress,
  similarBrands,
  type BrandIssuerOffer,
} from '../../utils/bankosBrandDetail'

const offers: BrandIssuerOffer[] = [
  {
    bankId: 'santander',
    bankName: 'Santander',
    color: '#EC0000',
    credit: 'Con Farmacard: 10% todos los días y 25% en productos seleccionados',
    debit: 'Con Farmacard: 10% todos los días y 25% en productos seleccionados',
    days: null,
  },
  {
    bankId: 'brou',
    bankName: 'BROU',
    color: '#005ca7',
    credit: 'Los miércoles 10% de descuento con crédito BROU',
    debit: null,
    days: [3, 6, 7],
  },
  {
    bankId: 'mercadopago',
    bankName: 'Mercado Pago',
    color: '#00aff0',
    credit: null,
    debit: '2x1 en entradas',
    days: [5],
  },
]

describe('bestPercent', () => {
  it('reads the highest percentage and ignores non-percent promos', () => {
    expect(bestPercent('10% todos los días y 25% en seleccionados')).toBe(25)
    expect(bestPercent('hasta 30 % de reintegro')).toBe(30)
    expect(bestPercent('12,5% de descuento')).toBe(12.5)
    expect(bestPercent('2x1 en entradas')).toBeNull()
    expect(bestPercent('150% más puntos')).toBeNull()
    expect(bestPercent(null)).toBeNull()
  })
})

describe('issuerRows', () => {
  const rows = issuerRows(offers)

  it('makes one row per issuer and payment method, skipping empty texts', () => {
    expect(rows.map(r => r.id)).toEqual([
      'santander_credit',
      'santander_debit',
      'brou_credit',
      'mercadopago_debit',
    ])
  })

  it('sorts the best percentage first and the non-percent promos last', () => {
    expect(rows[0]!.bestPct).toBe(25)
    expect(rows.at(-1)!.bestPct).toBeNull()
  })

  it('labels the payment method by issuer and the days in words', () => {
    expect(rows.find(r => r.id === 'mercadopago_debit')!.kindLabel).toBe('QR')
    expect(rows.find(r => r.id === 'santander_debit')!.kindLabel).toBe('Débito')
    expect(rows.find(r => r.id === 'santander_credit')!.daysLabel).toBe('Todos los días')
    expect(rows.find(r => r.id === 'brou_credit')!.daysLabel).toMatch(/^Solo miércoles/)
  })

  it('keeps the issuer text untouched', () => {
    expect(rows.find(r => r.id === 'brou_credit')!.text).toBe(offers[1]!.credit)
  })

  it('matches the visitor cards by card id (issuer + method), not by issuer alone', () => {
    expect(rowsForCards(rows, ['brou_debit']).map(r => r.id)).toEqual([])
    expect(rowsForCards(rows, ['brou_credit', 'mercadopago_debit']).map(r => r.id)).toEqual([
      'brou_credit',
      'mercadopago_debit',
    ])
  })
})

describe('daysLabel', () => {
  it('says every day when the catalog declares no restriction', () => {
    expect(daysLabel(null)).toBe('Todos los días')
    expect(daysLabel([1, 2, 3, 4, 5, 6, 7])).toBe('Todos los días')
  })
})

describe('similarBrands', () => {
  const base = { categories: ['Farmacias'], locations: 4 }
  const candidates = [
    { ...base, brandId: 'a', slug: 'a', name: 'A', rating: 4.9, bankIds: ['oca'] },
    { ...base, brandId: 'b', slug: 'b', name: 'B', rating: 4.1, bankIds: ['brou'] },
    { ...base, brandId: 'c', slug: 'c', name: 'C', rating: 4.5, bankIds: ['santander', 'brou'] },
    { ...base, brandId: 'self', slug: 'self', name: 'Self', rating: 5, bankIds: ['brou'] },
    {
      ...base,
      categories: ['Cines'],
      brandId: 'd',
      slug: 'd',
      name: 'D',
      rating: 5,
      bankIds: ['brou'],
    },
  ]

  it('puts brands with a shared issuer first, best rated first, same category only', () => {
    const out = similarBrands(
      { brandId: 'self', categories: ['Farmacias'], bankIds: ['brou'] },
      candidates
    )
    expect(out.map(s => s.slug)).toEqual(['c', 'b', 'a'])
    expect(out[0]!.shared).toBe(1)
    expect(out[2]!.shared).toBe(0)
  })

  it('returns nothing without a category', () => {
    expect(similarBrands({ brandId: 'x', categories: [], bankIds: [] }, candidates)).toEqual([])
  })
})

describe('nearbyOtherBrands', () => {
  const origin = { brandId: 'self', lat: -34.9, lng: -56.16 }
  const points = [
    { locationId: 'self-2', brandId: 'self', lat: -34.9001, lng: -56.16 },
    { locationId: 'far-1', brandId: 'far', lat: -34.8, lng: -56.16 },
    { locationId: 'b-2', brandId: 'b', lat: -34.903, lng: -56.16 },
    { locationId: 'b-1', brandId: 'b', lat: -34.9005, lng: -56.16 },
    { locationId: 'a-1', brandId: 'a', lat: -34.902, lng: -56.16 },
  ]

  it('keeps the nearest location of each OTHER brand within the radius, nearest first', () => {
    const out = nearbyOtherBrands(origin, points, 1000)
    expect(out.map(n => n.locationId)).toEqual(['b-1', 'a-1'])
    expect(out[0]!.distanceM).toBeGreaterThan(40)
    expect(out[0]!.distanceM).toBeLessThan(70)
  })

  it('honours the limit', () => {
    expect(nearbyOtherBrands(origin, points, 1000, 1)).toHaveLength(1)
  })
})

describe('shortAddress', () => {
  it('drops country, postal code and the department that repeats the city', () => {
    expect(
      shortAddress('Agr. Francisco Ros 2721, 11300 Montevideo, Departamento de Montevideo, Uruguay')
    ).toBe('Agr. Francisco Ros 2721, Montevideo')
    expect(
      shortAddress('Av. Gorlero 1001, 20100 Punta del Este, Departamento de Maldonado, Uruguay')
    ).toBe('Av. Gorlero 1001, Punta del Este, Maldonado')
    expect(shortAddress('')).toBeNull()
  })
})

describe('external links of the brand sheet', () => {
  it('accepts only http(s) URLs and turns an Instagram handle into its URL', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(safeExternalUrl('https://farmashop.com.uy')).toBe('https://farmashop.com.uy')
    expect(instagramUrl('@farmashop.uy')).toBe('https://www.instagram.com/farmashop.uy/')
    expect(instagramUrl('no es un handle')).toBeNull()
  })

  it('reads brand-info defensively: no summary or bad shape means nothing to show', () => {
    expect(sanitizeBrandInfo(null)).toBeNull()
    expect(sanitizeBrandInfo('<html>404</html>')).toBeNull()
    expect(sanitizeBrandInfo({ brandId: 'x', summary: null })).toBeNull()
    const info = sanitizeBrandInfo({
      brandId: 'farmashop',
      name: 'Farmashop',
      summary: 'Cadena de farmacias.',
      description: null,
      tags: ['farmacia', 3],
      website: 'javascript:void(0)',
      instagram: 'farmashop',
      images: [
        {
          url: 'https://farmashop.com.uy/a.jpg',
          sourceUrl: 'https://farmashop.com.uy',
          sourceName: 'Farmashop',
        },
        { url: 'http://insecure/a.jpg', sourceUrl: 'https://x', sourceName: 'X' },
        { url: 'https://x/b.jpg', sourceUrl: 'https://x', sourceName: '' },
      ],
      address: null,
    })
    expect(info?.tags).toEqual(['farmacia'])
    expect(info?.website).toBeNull()
    expect(info?.instagram).toBe('https://www.instagram.com/farmashop/')
    expect(info?.images.map(i => i.url)).toEqual(['https://farmashop.com.uy/a.jpg'])
  })
})

describe('location URLs', () => {
  it('accepts catalog ids and rejects junk', () => {
    expect(BANKOS_LOCATION_ID_RE.test('farmashop-001')).toBe(true)
    expect(BANKOS_LOCATION_ID_RE.test('../etc')).toBe(false)
    expect(BANKOS_LOCATION_ID_RE.test('')).toBe(false)
    expect(bankosLocationPath('farmashop-001')).toBe(
      '/descuentos-con-tarjeta-uruguay/local/farmashop-001'
    )
    expect(directionsUrl(-34.9, -56.1)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-34.9,-56.1'
    )
  })

  // 72 locales de 14 marcas (21/12/2026) tienen signos en el id porque Bankos arma el id con el
  // nombre: eran 404 aunque el sitemap y la ficha de la marca los enlazaban.
  const SIGNED_IDS = [
    'guapa!-001',
    'pet+-001',
    'bbcburger&sushi-002',
    'farmaciaasociacionespañola-003',
    '100%artesanal-001',
    "sociedaddegimnasial'avenir-001",
    'otero(byrotunda)-001',
    'opticagafas&+-001',
  ]

  it('accepts ids with the signs of the brand name, and still rejects what breaks a route', () => {
    for (const id of SIGNED_IDS) expect(BANKOS_LOCATION_ID_RE.test(id), id).toBe(true)
    for (const bad of ['a/b-001', 'a?b-001', 'a#b-001', 'a b-001', 'a,b-001', '.-001', '-001'])
      expect(BANKOS_LOCATION_ID_RE.test(bad), bad).toBe(false)
  })

  it('a signed id survives the link, the router and the sitemap encoding', () => {
    for (const id of SIGNED_IDS) {
      const linked = bankosLocationPath(id).split('/local/')[1]!
      expect(decodeURIComponent(linked)).toBe(id)
      // El módulo de sitemap codifica la ruta con ufo `encodePath`: recibe el id crudo.
      const inSitemap = encodePath(`/descuentos-con-tarjeta-uruguay/local/${id}`).split(
        '/local/'
      )[1]!
      expect(decodeURIComponent(inSitemap)).toBe(id)
    }
    const sitemap = readFileSync(
      fileURLToPath(new URL('../../server/api/__sitemap__/urls.get.ts', import.meta.url)),
      'utf8'
    )
    expect(sitemap).not.toContain('loc: bankosLocationPath(')
  })

  it('the APIs decode the id before matching it against the catalog', () => {
    for (const file of ['location/[id].get.ts', 'offers/[brandId].get.ts']) {
      const src = readFileSync(
        fileURLToPath(new URL(`../../server/api/bankos/${file}`, import.meta.url)),
        'utf8'
      )
      expect(src, file).toContain('{ decode: true }')
    }
  })

  it('the page validate() regex matches the shared one (validate cannot import catalogs)', () => {
    const page = readFileSync(
      fileURLToPath(
        new URL('../../pages/descuentos-con-tarjeta-uruguay/local/[local].vue', import.meta.url)
      ),
      'utf8'
    )
    expect(page).toContain(BANKOS_LOCATION_ID_RE.source)
  })
})

describe('location pages: robots and sitemap share one rule', () => {
  const read = (rel: string) =>
    readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8')

  it('the page indexes only what the route marks indexable, with a self canonical', () => {
    const page = read('pages/descuentos-con-tarjeta-uruguay/local/[local].vue')
    expect(page).toMatch(/robots: \(\) => \(indexable\.value \?/)
    expect(page).toContain("'noindex, follow'")
    expect(page).toContain("rel: 'canonical'")
  })

  it('the route and the sitemap both decide with locationPageIndexable', () => {
    expect(read('server/api/bankos/location/[id].get.ts')).toContain('locationPageIndexable(')
    expect(read('server/utils/bankosLocationIndex.ts')).toContain('locationPageIndexable(')
    expect(read('server/api/__sitemap__/urls.get.ts')).toContain('loadIndexableBankosLocationIds(')
  })
})

describe('location pages: the other locales of the brand', () => {
  const page = readFileSync(
    fileURLToPath(
      new URL('../../pages/descuentos-con-tarjeta-uruguay/local/[local].vue', import.meta.url)
    ),
    'utf8'
  )

  // «Uno de los 3 locales de Damen» y ningún enlace: la marca no tenía página (menos de 4 locales
  // y un emisor, la mayoría). El mapa buscando el nombre muestra esos locales.
  it('a brand without its own page links to the map searching its name', () => {
    expect(page).toMatch(/query: \{ q: detail\.value\.brandName \}/)
    expect(page).toMatch(/v-else-if="brandOnMap"[^>]*rel="nofollow"/)
    expect(page.match(/v-else-if="brandOnMap"/g)).toHaveLength(2)
  })
})

describe('issuersWithKinds: quién lo da, con qué medio de pago', () => {
  const offer = (
    bankId: string,
    bankName: string,
    credit: string | null,
    debit: string | null
  ) => ({
    bankId,
    bankName,
    color: '#000',
    credit,
    debit,
    days: null,
  })

  it('nombra el medio de pago: BROU débito no confunde con un descuento de BROU crédito', () => {
    expect(
      issuersWithKinds([
        offer('santander', 'Santander', '10%', '10%'),
        offer('brou', 'BROU', '10%', null),
      ])
    ).toBe('Santander (crédito y débito) y BROU (crédito)')
  })

  it('junta dos ofertas del mismo emisor y usa «e» antes de Itaú', () => {
    expect(
      issuersWithKinds([
        offer('oca', 'OCA', '5%', null),
        offer('oca', 'OCA', null, '5%'),
        offer('itau', 'Itaú', null, '15%'),
      ])
    ).toBe('OCA (crédito y débito) e Itaú (débito)')
  })

  it('sin medio de pago confirmado, sólo el nombre', () => {
    expect(
      issuersWithKinds([{ ...offer('anda', 'ANDA', '5%', '5%'), kindUnconfirmed: true }])
    ).toBe('ANDA')
  })
})
