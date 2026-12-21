// El catálogo de descuentos con dos fuentes: Bankos (la base) y Tengui (el snapshot diario).
//
// Lo que se cuida acá es lo que no se ve en una captura: que nada de Bankos se pise, que un nivel
// de producto no se convierta en «el máximo para todos», que dos fuentes que dicen cosas distintas
// no terminen en una oferta inventada, y que un dato que falta (día, tipo de tarjeta, coordenada,
// alcance) quede dicho como faltante en vez de rellenado.
import { describe, expect, it } from 'vitest'
import {
  DISCOUNT_CATEGORIES,
  KINGUI_CATEGORY_MAP,
  KINGUI_SUBCATEGORY_MAP,
  SAME_STORE_METERS,
  departmentOfAddress,
  discountCategoryFor,
  kindsFromText,
  legacyTextFor,
  mergeDiscountSources,
  metersBetween,
  offerDays,
  offerIsLive,
  projectOffer,
  resolveBranchScope,
  siteBankId,
  type CatalogData,
  type DiscountOffer,
  type KinguiBrandInput,
  type KinguiData,
  type KinguiOfferInput,
  type KinguiProductInput,
} from '../../utils/discountCatalog'
import { BANKOS_LOCATION_ID_RE } from '../../utils/bankosBrandDetail'

const TODAY = '2026-12-19'
const ALL_DAYS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']

const PRODUCTS: KinguiProductInput[] = [
  {
    id: 'itau-infinite',
    bankId: 'itau',
    name: 'Visa Infinite',
    network: 'visa',
    level: 'infinite',
    kind: 'credito',
  },
  {
    id: 'itau-clasica',
    bankId: 'itau',
    name: 'Visa Clásica',
    network: 'visa',
    level: 'clasica',
    kind: 'credito',
  },
  {
    id: 'itau-debito',
    bankId: 'itau',
    name: 'Débito Itaú',
    network: 'visa',
    level: null,
    kind: 'debito',
  },
]
const productMap = new Map(PRODUCTS.map(p => [p.id, p]))

/** Un Bankos mínimo: una farmacia con dos locales en Montevideo, descontada por Itaú con crédito. */
function bankos(): CatalogData {
  return {
    brands: {
      farma: {
        brandId: 'farma',
        name: 'Farma',
        avgRating: 4.4,
        categories: ['Farmacias'],
        keywords: ['farmacia'],
      },
    },
    locations: {
      'farma-1': {
        locationId: 'farma-1',
        brandId: 'farma',
        location: { coordinates: [-56.1645, -34.9011] },
        rating: 4.5,
      },
      'farma-2': {
        locationId: 'farma-2',
        brandId: 'farma',
        location: { coordinates: [-56.2, -34.88] },
      },
    },
    bankBrands: {
      itau: {
        farma: {
          creditDescription: '15% con crédito Itaú',
          debitDescription: null,
          hasCredit: true,
          hasDebit: false,
          availableDays: [3],
        },
      },
    },
    brandLocations: { farma: ['farma-1', 'farma-2'] },
  }
}

function offer(over: Partial<KinguiOfferInput> = {}): KinguiOfferInput {
  return {
    sourceId: 'itau:promo:x',
    bankId: 'itau',
    percentage: 25,
    extra: null,
    cardLabel: 'Itaú',
    text: '25% en farmacias',
    days: ALL_DAYS,
    startsAt: null,
    endsAt: null,
    branchScope: null,
    termsUrl: 'https://example.com/bases',
    conditions: ['Tope de $ 2.000 por mes'],
    levels: [],
    history: [],
    ...over,
  }
}

function brand(over: Partial<KinguiBrandInput> = {}): KinguiBrandInput {
  return {
    id: 'kingui-aaaaaaaaaaaaaaaaaaaa',
    name: 'Café Nuevo',
    category: 'Gastronomía',
    subcategory: 'Cafés y panaderías',
    subcategories: ['Cafés y panaderías'],
    logoUrl: 'https://example.com/logo.png',
    rating: 4.6,
    reviewCount: 320,
    priceLevel: 2,
    points: [
      {
        address: 'Av. Brasil 2500, 11300 Montevideo, Departamento de Montevideo',
        longitude: -56.15,
        latitude: -34.91,
        rating: 4.6,
        reviewCount: 320,
        hours: null,
      },
    ],
    website: null,
    instagram: null,
    firstSeenAt: '2026-12-10',
    offers: [offer()],
    bankosBrandId: null,
    ...over,
  }
}

const kingui = (...brands: KinguiBrandInput[]): KinguiData => ({ brands, products: PRODUCTS })
const merge = (base: CatalogData, data: KinguiData | null) =>
  mergeDiscountSources(base, data, { today: TODAY })

describe('sin la segunda fuente', () => {
  it('devuelve EL MISMO objeto de Bankos: la salida de siempre y los índices memoizados valen', () => {
    const base = bankos()
    expect(merge(base, null).data).toBe(base)
    expect(merge(base, { brands: [], products: [] }).data).toBe(base)
  })

  it('una fuente sin ninguna oferta vigente no cambia nada', () => {
    const base = bankos()
    const result = merge(base, kingui(brand({ offers: [offer({ endsAt: '2026-12-01' })] })))
    expect(Object.keys(result.data.brands)).toEqual(['farma'])
    expect(result.stats.notLiveOffers).toBe(1)
    expect(result.stats.newBrands).toBe(0)
  })
})

describe('Bankos no se toca', () => {
  it('ningún objeto de Bankos se muta, aunque la marca esté en las dos fuentes', () => {
    const base = bankos()
    const frozen = JSON.stringify(base)
    const result = merge(
      base,
      kingui(
        brand({
          id: 'kingui-farma',
          name: 'Farma',
          bankosBrandId: 'farma',
          offers: [offer(), offer({ sourceId: 'brou:x', bankId: 'brou', text: '10% con BROU' })],
        }),
        brand()
      )
    )
    expect(JSON.stringify(base)).toBe(frozen)
    expect(result.data).not.toBe(base)
    expect(result.data.brands).not.toBe(base.brands)
    expect(result.data.bankBrands.itau).not.toBe(base.bankBrands.itau)
  })

  it('un par que está en las dos conserva el texto, los días y el id de Bankos', () => {
    const result = merge(
      bankos(),
      kingui(brand({ id: 'kingui-farma', name: 'Farmacia Farma SA', bankosBrandId: 'farma' }))
    )
    const pair = result.data.bankBrands.itau!.farma!
    expect(pair.creditDescription).toBe('15% con crédito Itaú')
    expect(pair.debitDescription).toBeNull()
    expect(pair.availableDays).toEqual([3])
    expect(pair.source).toBe('both')
    // La oferta de la otra fuente va AL LADO, entera y con su fuente: no reemplaza ni se mezcla.
    expect(pair.offers).toHaveLength(1)
    expect(pair.offers![0]).toMatchObject({
      source: 'kingui',
      percentage: 25,
      text: '25% en farmacias',
      conditions: ['Tope de $ 2.000 por mes'],
      termsUrl: 'https://example.com/bases',
    })
    expect(result.data.brands.farma!.name).toBe('Farma')
    expect(result.data.brands.farma!.source).toBe('both')
    expect(result.stats).toMatchObject({ sharedPairs: 1, newPairs: 0, newBrands: 0 })
  })

  it('dos fuentes con condiciones distintas: no se concatena nada ni se unen los días', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          id: 'kingui-farma',
          bankosBrandId: 'farma',
          offers: [offer({ text: '20% los viernes', percentage: 20, days: ['vie'] })],
        })
      )
    )
    const pair = result.data.bankBrands.itau!.farma!
    expect(pair.creditDescription).toBe('15% con crédito Itaú')
    expect(pair.creditDescription).not.toContain('viernes')
    expect(pair.availableDays).toEqual([3])
    expect(pair.offers![0]!.days).toEqual([5])
  })

  it('la marca compartida recibe logo y opiniones sin perder su rubro ni su nota de Bankos', () => {
    const result = merge(bankos(), kingui(brand({ id: 'kingui-farma', bankosBrandId: 'farma' })))
    expect(result.data.brands.farma).toMatchObject({
      categories: ['Farmacias'],
      keywords: ['farmacia'],
      avgRating: 4.4,
      logoUrl: 'https://example.com/logo.png',
      reviews: { rating: 4.6, count: 320 },
      priceLevel: 2,
      firstSeenAt: '2026-12-10',
    })
  })
})

describe('marcas, pares y locales nuevos', () => {
  it('una marca que Bankos no tiene entra con id kingui-*, rubro del sitio y texto legible', () => {
    const result = merge(bankos(), kingui(brand()))
    const id = 'kingui-aaaaaaaaaaaaaaaaaaaa'
    expect(result.data.brands[id]).toMatchObject({
      brandId: id,
      name: 'Café Nuevo',
      categories: ['Cafeterías'],
      source: 'kingui',
      avgRating: 4.6,
      reviews: { rating: 4.6, count: 320 },
    })
    const pair = result.data.bankBrands.itau![id]!
    expect(pair.source).toBe('kingui')
    expect(pair.offers).toHaveLength(1)
    const locations = result.data.brandLocations[id]!
    expect(locations).toHaveLength(1)
    expect(locations[0]).toMatch(/^kingui-/)
    expect(locations[0]).toMatch(BANKOS_LOCATION_ID_RE)
    expect(result.data.locations[locations[0]!]).toMatchObject({
      brandId: id,
      source: 'kingui',
      location: { coordinates: [-56.15, -34.91] },
      address: 'Av. Brasil 2500, 11300 Montevideo, Departamento de Montevideo',
    })
    expect(result.stats).toMatchObject({ newBrands: 1, newPairs: 1, newLocations: 1 })
  })

  it('los ids nuevos son estables entre corridas', () => {
    const a = merge(bankos(), kingui(brand()))
    const b = merge(bankos(), kingui(brand()))
    expect(Object.keys(a.data.locations)).toEqual(Object.keys(b.data.locations))
    const offersOf = (data: CatalogData) =>
      data.bankBrands.itau!['kingui-aaaaaaaaaaaaaaaaaaaa']!.offers!.map(o => o.id)
    expect(offersOf(a.data)).toEqual(offersOf(b.data))
  })

  it('una marca sin coordenadas entra como marca, sin ningún local inventado', () => {
    const result = merge(bankos(), kingui(brand({ points: [] })))
    const id = 'kingui-aaaaaaaaaaaaaaaaaaaa'
    expect(result.data.brands[id]).toBeDefined()
    expect(result.data.brandLocations[id]).toEqual([])
    expect(result.data.bankBrands.itau![id]).toBeDefined()
    expect(Object.keys(result.data.locations)).toEqual(['farma-1', 'farma-2'])
    expect(result.stats.newBrandsWithoutLocation).toBe(1)
  })

  it('una coordenada inválida no es un local', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          points: [
            { address: 'x', longitude: Number.NaN, latitude: -34.9 },
            { address: 'y', longitude: -56.1, latitude: 134.9 },
          ],
        })
      )
    )
    expect(result.data.brandLocations['kingui-aaaaaaaaaaaaaaaaaaaa']).toEqual([])
  })

  it('un punto pegado a un local de Bankos de la misma marca es EL MISMO local: no suma pin', () => {
    const near = brand({
      id: 'kingui-farma',
      bankosBrandId: 'farma',
      points: [
        // ~5 m del local farma-1.
        { address: 'Av. 18 de Julio 1000', longitude: -56.16455, latitude: -34.9011 },
        // ~150 m: misma cuadra geocodificada distinto.
        { address: 'Av. 18 de Julio 1010', longitude: -56.1661, latitude: -34.9011 },
      ],
    })
    const result = merge(bankos(), kingui(near))
    expect(result.data.brandLocations.farma).toEqual(['farma-1', 'farma-2'])
    expect(result.stats.newLocations).toBe(0)
    // A cinco metros, la dirección de la fuente se le puede atribuir al local de Bankos.
    expect(result.data.locations['farma-1']!.address).toBe('Av. 18 de Julio 1000')
    expect(result.data.locations['farma-2']!.address).toBeUndefined()
  })

  it('la ficha de Google Maps viaja con el local: prestada al de Bankos a cinco metros, propia en uno nuevo', () => {
    const cid = 'https://maps.google.com/?cid=1234567890'
    const near = brand({
      id: 'kingui-farma',
      bankosBrandId: 'farma',
      points: [
        { address: 'Av. 18 de Julio 1000', longitude: -56.16455, latitude: -34.9011, mapsUrl: cid },
        {
          address: 'Gorlero 800',
          longitude: -54.95,
          latitude: -34.96,
          mapsUrl: 'https://evil.example/?cid=1',
        },
      ],
    })
    const result = merge(bankos(), kingui(near))
    expect(result.data.locations['farma-1']).toMatchObject({
      address: 'Av. 18 de Julio 1000',
      mapsUrl: cid,
    })
    // Lo que no es un enlace https de Google no se publica.
    const added = result.data.brandLocations.farma![2]!
    expect(result.data.locations[added]!.mapsUrl).toBeNull()
  })

  it('la ficha oficial del emisor llega a la marca, revisada campo por campo', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          officialListings: [
            {
              bankId: 'elpais',
              url: 'https://www.clubelpais.com.uy/comercio/cafe-nuevo/',
              places: ['Punta Carretas Shopping Nivel II, Montevideo', '', 42],
              chainWide: false,
              phone: '2711 7029',
            },
            {
              bankId: 'itau',
              url: 'javascript:alert(1)',
              places: [],
              chainWide: true,
              phone: null,
            },
          ],
        })
      )
    )
    expect(result.data.brands['kingui-aaaaaaaaaaaaaaaaaaaa']!.officialListings).toEqual([
      {
        bankId: 'clubelpais',
        url: 'https://www.clubelpais.com.uy/comercio/cafe-nuevo/',
        places: ['Punta Carretas Shopping Nivel II, Montevideo'],
        placeCount: 1,
        departments: [],
        chainWide: false,
        phone: '2711 7029',
      },
    ])
  })

  it('una sucursal lejos de todo local conocido sí es un local nuevo, con el id de Bankos de la marca', () => {
    const far = brand({
      id: 'kingui-farma',
      bankosBrandId: 'farma',
      points: [{ address: 'Gorlero 800, Punta del Este', longitude: -54.95, latitude: -34.96 }],
    })
    const result = merge(bankos(), kingui(far))
    const ids = result.data.brandLocations.farma!
    expect(ids.slice(0, 2)).toEqual(['farma-1', 'farma-2'])
    expect(ids).toHaveLength(3)
    expect(result.data.locations[ids[2]!]).toMatchObject({ brandId: 'farma', source: 'kingui' })
  })

  it('el mismo punto repetido en la fuente no son dos locales', () => {
    const point = { address: 'Av. Brasil 2500', longitude: -56.15, latitude: -34.91 }
    const result = merge(bankos(), kingui(brand({ points: [point, { ...point }] })))
    expect(result.data.brandLocations['kingui-aaaaaaaaaaaaaaaaaaaa']).toHaveLength(1)
  })

  it('la regla de cercanía mide lo que dice', () => {
    expect(SAME_STORE_METERS).toBe(300)
    expect(metersBetween([-56.1645, -34.9011], [-56.1645, -34.9011])).toBe(0)
    const oneDegreeLat = metersBetween([-56, -34], [-56, -35])
    expect(oneDegreeLat).toBeGreaterThan(110_000)
    expect(oneDegreeLat).toBeLessThan(112_000)
  })

  it('dos marcas de la fuente cruzadas a la misma marca de Bankos: la segunda no entra', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({ id: 'kingui-a', bankosBrandId: 'farma', offers: [offer({ bankId: 'brou' })] }),
        brand({ id: 'kingui-b', bankosBrandId: 'farma', offers: [offer({ bankId: 'oca' })] })
      )
    )
    expect(result.data.bankBrands.brou?.farma).toBeDefined()
    expect(result.data.bankBrands.oca?.farma).toBeUndefined()
  })

  it('una oferta de un emisor que el sitio no conoce no entra', () => {
    const result = merge(
      bankos(),
      kingui(brand({ offers: [offer({ bankId: 'banco-inventado' })] }))
    )
    expect(result.stats.unknownBankOffers).toBe(1)
    expect(result.data.brands['kingui-aaaaaaaaaaaaaaaaaaaa']).toBeUndefined()
  })

  it('Club El País viaja con el id del sitio', () => {
    expect(siteBankId('elpais')).toBe('clubelpais')
    expect(siteBankId('itau')).toBe('itau')
    expect(siteBankId('nadie')).toBeNull()
    const result = merge(bankos(), kingui(brand({ offers: [offer({ bankId: 'elpais' })] })))
    expect(result.data.bankBrands.clubelpais?.['kingui-aaaaaaaaaaaaaaaaaaaa']).toBeDefined()
    expect(result.data.bankBrands.elpais).toBeUndefined()
  })
})

describe('cada nivel de producto es una oferta propia', () => {
  const leveled = offer({
    percentage: 25,
    text: 'Hasta 25% en restaurantes',
    levels: [
      { productos: ['itau-infinite'], pct: 25 },
      { productos: ['itau-clasica'], pct: 15 },
      { products: ['itau-debito'], pct: 10 },
    ],
  })

  it('tres niveles → tres ofertas, cada una con SU porcentaje y SUS productos', () => {
    const offers = projectOffer(leveled, 'itau', 'b', { products: productMap })
    expect(offers.map(o => [o.percentage, o.kind, o.productIds, o.cardLabel])).toEqual([
      [25, 'credit', ['itau-infinite'], 'Visa Infinite'],
      [15, 'credit', ['itau-clasica'], 'Visa Clásica'],
      [10, 'debit', ['itau-debito'], 'Débito Itaú'],
    ])
    expect(new Set(offers.map(o => o.id)).size).toBe(3)
  })

  it('el texto del par dice «hasta», no le promete el máximo a cualquier tarjeta', () => {
    const result = merge(bankos(), kingui(brand({ offers: [leveled] })))
    const pair = result.data.bankBrands.itau!['kingui-aaaaaaaaaaaaaaaaaaaa']!
    expect(pair.creditDescription).toMatch(/^Hasta 25% de descuento según la tarjeta/)
    // El débito tiene un solo nivel: su número, no el de la tarjeta más cara.
    expect(pair.debitDescription).toBe('10% de descuento. Hasta 25% en restaurantes')
    expect(pair.hasCredit).toBe(true)
    expect(pair.hasDebit).toBe(true)
    expect(pair.offers).toHaveLength(3)
  })

  it('un nivel con productos de crédito y de débito se parte en dos ofertas', () => {
    const offers = projectOffer(
      offer({ levels: [{ products: ['itau-infinite', 'itau-debito'], pct: 20 }] }),
      'itau',
      'b',
      { products: productMap }
    )
    expect(offers.map(o => [o.kind, o.productIds])).toEqual([
      ['credit', ['itau-infinite']],
      ['debit', ['itau-debito']],
    ])
  })

  it('un nivel que la fuente repite entero es una sola oferta', () => {
    const offers = projectOffer(
      offer({
        levels: [
          { products: ['itau-infinite'], pct: 20 },
          { products: ['itau-infinite'], pct: 20 },
        ],
      }),
      'itau',
      'b',
      { products: productMap }
    )
    expect(offers).toHaveLength(1)
  })

  it('los mismos productos con dos porcentajes son dos ofertas con ids distintos', () => {
    const offers = projectOffer(
      offer({
        levels: [
          { products: ['itau-infinite'], pct: 20 },
          { products: ['itau-infinite'], pct: 30 },
        ],
      }),
      'itau',
      'b',
      { products: productMap }
    )
    expect(offers.map(o => o.percentage)).toEqual([20, 30])
    expect(new Set(offers.map(o => o.id)).size).toBe(2)
  })

  it('el id de una oferta no depende de su porcentaje ni de su texto (cambian sin ser otra oferta)', () => {
    const before = projectOffer(leveled, 'itau', 'b', { products: productMap })
    const after = projectOffer(
      {
        ...leveled,
        text: 'Ahora 30%',
        levels: [{ productos: ['itau-infinite'], pct: 30 }],
      },
      'itau',
      'b',
      { products: productMap }
    )
    expect(after[0]!.id).toBe(before[0]!.id)
  })

  it('sin id de la fuente, el id sale del contenido y sigue siendo estable', () => {
    const anonymous = offer({ sourceId: null })
    const a = projectOffer(anonymous, 'brou', 'b', { products: productMap })
    const b = projectOffer({ ...anonymous }, 'brou', 'b', { products: productMap })
    expect(a[0]!.id).toBe(b[0]!.id)
    expect(a[0]!.id).toMatch(/^x/)
    const other = projectOffer({ ...anonymous, text: 'Otro titular' }, 'brou', 'b', {
      products: productMap,
    })
    expect(other[0]!.id).not.toBe(a[0]!.id)
  })
})

describe('crédito o débito: se resuelve con datos, no con suposiciones', () => {
  const plain = (over: Partial<KinguiOfferInput> = {}) =>
    offer({
      bankId: 'brou',
      sourceId: 'brou:x',
      levels: [],
      percentage: 10,
      text: '10% de descuento',
      ...over,
    })
  const kinds = (o: KinguiOfferInput, bankosKind?: 'credit' | 'debit' | null) =>
    projectOffer(o, 'brou', 'b', { products: productMap, bankosKind }).map(x => x.kind)

  it('1º los productos del nivel', () => {
    expect(
      projectOffer(
        offer({ text: 'con débito', levels: [{ products: ['itau-infinite'], pct: 5 }] }),
        'itau',
        'b',
        { products: productMap }
      ).map(o => o.kind)
    ).toEqual(['credit'])
  })

  it('2º lo que el texto dice explícitamente', () => {
    expect(kinds(plain({ text: '10% con tarjetas de crédito BROU' }))).toEqual(['credit'])
    expect(kinds(plain({ conditions: ['Válido con débito y crédito'] }))).toEqual([
      'credit',
      'debit',
    ])
    expect(kindsFromText(['Pagando con tu tarjeta'])).toEqual([])
  })

  it('la etiqueta de la tarjeta también dice el tipo («Visa Infinite crédito»)', () => {
    expect(kinds(plain({ cardLabel: 'Visa Infinite crédito' }))).toEqual(['credit'])
  })

  it('un producto de débito con nombre de crédito lo aclara en la etiqueta (Itaú «Visa Infinite»)', () => {
    const products = new Map([
      ...productMap,
      [
        'itau-pb-debito',
        {
          id: 'itau-pb-debito',
          bankId: 'itau',
          name: 'Visa Infinite',
          network: 'visa',
          level: null,
          kind: 'debito',
        },
      ],
    ])
    const offers = projectOffer(
      offer({
        levels: [{ products: ['itau-infinite', 'itau-pb-debito', 'itau-debito'], pct: 25 }],
      }),
      'itau',
      'b',
      { products }
    )
    expect(offers.map(o => [o.kind, o.cardLabel])).toEqual([
      ['credit', 'Visa Infinite'],
      // «Débito Itaú» ya lo dice: no se repite.
      ['debit', 'Visa Infinite débito, Débito Itaú'],
    ])
  })

  it('3º el tipo de Bankos para el mismo par', () => {
    expect(kinds(plain(), 'debit')).toEqual(['debit'])
  })

  it('4º si nada alcanza queda sin confirmar, y así se lista en los dos', () => {
    expect(kinds(plain())).toEqual(['unknown'])
    const result = merge(bankos(), kingui(brand({ offers: [plain()] })))
    const pair = result.data.bankBrands.brou!['kingui-aaaaaaaaaaaaaaaaaaaa']!
    expect(pair.kindUnconfirmed).toBe(true)
    expect(pair.hasCredit).toBe(true)
    expect(pair.hasDebit).toBe(true)
    expect(pair.creditDescription).toContain('sin confirmar')
    expect(pair.debitDescription).toContain('sin confirmar')
    expect(result.stats.unknownKindOffers).toBe(1)
  })

  it('un producto desconocido no se adivina', () => {
    expect(
      projectOffer(offer({ levels: [{ products: ['producto-nuevo'], pct: 5 }] }), 'itau', 'b', {
        products: productMap,
      }).map(o => o.kind)
    ).toEqual(['unknown'])
  })

  it('un emisor con un solo medio de pago no necesita que la oferta lo diga', () => {
    const offers = projectOffer(
      offer({ bankId: 'mercadopago', sourceId: 'mp:x', levels: [] }),
      'mercadopago',
      'b',
      { products: productMap }
    )
    expect(offers.map(o => o.kind)).toEqual(['debit'])
  })

  it('el tipo confirmado de un par nuevo no lleva la aclaración', () => {
    const result = merge(
      bankos(),
      kingui(brand({ offers: [plain({ text: '10% con crédito BROU' })] }))
    )
    const pair = result.data.bankBrands.brou!['kingui-aaaaaaaaaaaaaaaaaaaa']!
    expect(pair.kindUnconfirmed).toBeUndefined()
    expect(pair.creditDescription).toBe('10% con crédito BROU')
    expect(pair.debitDescription).toBeNull()
    expect(pair.hasDebit).toBe(false)
  })
})

describe('días', () => {
  it('los siete días son «todos», confirmado', () => {
    expect(offerDays(ALL_DAYS)).toEqual({ days: null, confirmed: true })
  })

  it('una lista parcial pasa a días ISO ordenados', () => {
    expect(offerDays(['sab', 'mie', 'dom'])).toEqual({ days: [3, 6, 7], confirmed: true })
  })

  it('sin lista NO es «todos los días»: queda sin confirmar', () => {
    expect(offerDays(null)).toEqual({ days: null, confirmed: false })
    expect(offerDays([])).toEqual({ days: null, confirmed: false })
    expect(offerDays(undefined)).toEqual({ days: null, confirmed: false })
  })

  it('un día que no se entiende deja toda la lista sin confirmar', () => {
    expect(offerDays(['lun', 'feriados'])).toEqual({ days: null, confirmed: false })
  })

  it('el par nuevo lleva los días de sus ofertas y avisa cuando no los sabe', () => {
    const id = 'kingui-aaaaaaaaaaaaaaaaaaaa'
    const wednesday = merge(bankos(), kingui(brand({ offers: [offer({ days: ['mie'] })] })))
    expect(wednesday.data.bankBrands.itau![id]).toMatchObject({ availableDays: [3] })
    expect(wednesday.data.bankBrands.itau![id]!.daysUnconfirmed).toBeUndefined()

    const unknown = merge(bankos(), kingui(brand({ offers: [offer({ days: null })] })))
    expect(unknown.data.bankBrands.itau![id]).toMatchObject({
      availableDays: null,
      daysUnconfirmed: true,
    })
    expect(unknown.data.bankBrands.itau![id]!.offers![0]).toMatchObject({
      days: null,
      daysConfirmed: false,
    })
  })

  it('dos ofertas del mismo par con días distintos: el par suma los días, cada oferta guarda los suyos', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          offers: [
            offer({ sourceId: 'a', days: ['lun'] }),
            offer({ sourceId: 'b', days: ['vie'], percentage: 10, text: '10% los viernes' }),
          ],
        })
      )
    )
    const pair = result.data.bankBrands.itau!['kingui-aaaaaaaaaaaaaaaaaaaa']!
    expect(pair.availableDays).toEqual([1, 5])
    expect(pair.offers!.map(o => o.days)).toEqual([[1], [5]])
  })
})

describe('vigencia', () => {
  it('una oferta vencida o que todavía no empezó no entra; una fecha ilegible no la saca', () => {
    expect(offerIsLive({ startsAt: null, endsAt: null }, TODAY)).toBe(true)
    expect(offerIsLive({ startsAt: null, endsAt: '2026-12-19' }, TODAY)).toBe(true)
    expect(offerIsLive({ startsAt: null, endsAt: '2026-12-18' }, TODAY)).toBe(false)
    expect(offerIsLive({ startsAt: '2026-12-20', endsAt: null }, TODAY)).toBe(false)
    expect(offerIsLive({ startsAt: '2026-12-19', endsAt: '2027-01-31T23:59:00Z' }, TODAY)).toBe(
      true
    )
    expect(offerIsLive({ startsAt: null, endsAt: 'hasta agotar stock' }, TODAY)).toBe(true)
  })

  it('la marca cuya única oferta venció no aparece; la que tiene otra vigente sí, sin la vencida', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          offers: [
            offer({ sourceId: 'vieja', endsAt: '2026-11-30' }),
            offer({
              sourceId: 'viva',
              endsAt: '2027-01-31',
              percentage: 10,
              text: '10% hasta enero',
            }),
          ],
        })
      )
    )
    const offers = result.data.bankBrands.itau!['kingui-aaaaaaaaaaaaaaaaaaaa']!.offers!
    expect(offers).toHaveLength(1)
    expect(offers[0]).toMatchObject({ endsAt: '2027-01-31', percentage: 10 })
  })
})

describe('alcance por sucursal', () => {
  const points = [
    {
      locationId: 'mvd',
      address: 'Av. 18 de Julio 1906, 11200 Montevideo, Departamento de Montevideo',
    },
    { locationId: 'pde', address: 'Gorlero 800, 20100 Punta del Este, Departamento de Maldonado' },
    { locationId: 'sin', address: null },
  ]

  it('un departamento ubica los locales de ese departamento, y sólo ésos', () => {
    expect(resolveBranchScope('Maldonado', points)).toEqual(['pde'])
    expect(resolveBranchScope('Departamento de Maldonado', points)).toEqual(['pde'])
    expect(resolveBranchScope('Montevideo', points)).toEqual(['mvd'])
    expect(resolveBranchScope('Rivera', points)).toEqual([])
  })

  it('una dirección o una localidad ubica el local que la nombra', () => {
    expect(resolveBranchScope('18 de Julio 1906', points)).toEqual(['mvd'])
    expect(resolveBranchScope('Punta del Este', points)).toEqual(['pde'])
  })

  it('un texto que no ubica nada no se aplica a ningún local', () => {
    expect(resolveBranchScope('Centro', points)).toEqual([])
    expect(resolveBranchScope('Ii', points)).toEqual([])
    expect(resolveBranchScope('', points)).toEqual([])
  })

  it('el departamento sale del final de la dirección, no de una calle que se llama igual', () => {
    expect(
      departmentOfAddress('Maldonado 1234, 11100 Montevideo, Departamento de Montevideo')
    ).toBe('montevideo')
    expect(departmentOfAddress('Rivera 500, Departamento de Paysandú, Uruguay')).toBe('paysandu')
    expect(departmentOfAddress('Av. Italia 3000, Montevideo')).toBeNull()
  })

  const twoCities = [
    {
      address: 'Av. Brasil 2500, 11300 Montevideo, Departamento de Montevideo',
      longitude: -56.15,
      latitude: -34.91,
    },
    {
      address: 'Gorlero 800, 20100 Punta del Este, Departamento de Maldonado',
      longitude: -54.95,
      latitude: -34.96,
    },
  ]

  it('un par cuya única oferta es «sólo en Maldonado» vale sólo en el local de Maldonado', () => {
    const result = merge(
      bankos(),
      kingui(brand({ points: twoCities, offers: [offer({ branchScope: 'Maldonado' })] }))
    )
    const id = 'kingui-aaaaaaaaaaaaaaaaaaaa'
    const pair = result.data.bankBrands.itau![id]!
    const [, maldonado] = result.data.brandLocations[id]!
    expect(pair.onlyLocationIds).toEqual([maldonado])
    expect(pair.offers![0]).toMatchObject({ branchScope: 'Maldonado', locationIds: [maldonado] })
    expect(result.stats).toMatchObject({ scopedOffers: 1, scopedUnresolved: 0 })
  })

  it('un alcance que no se puede ubicar deja el par sólo como marca: ningún local lo recibe', () => {
    const result = merge(
      bankos(),
      kingui(brand({ points: twoCities, offers: [offer({ branchScope: 'Centro' })] }))
    )
    const pair = result.data.bankBrands.itau!['kingui-aaaaaaaaaaaaaaaaaaaa']!
    expect(pair.onlyLocationIds).toEqual([])
    expect(pair.offers![0]!.branchScope).toBe('Centro')
    expect(result.stats.scopedUnresolved).toBe(1)
  })

  it('con una oferta general al lado, el par vale en todos los locales y el texto es el general', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          points: twoCities,
          offers: [
            offer({ sourceId: 'general', percentage: 10, text: '10% con crédito en todos lados' }),
            offer({
              sourceId: 'local',
              percentage: 30,
              text: '30% con crédito en Punta',
              branchScope: 'Maldonado',
            }),
          ],
        })
      )
    )
    const pair = result.data.bankBrands.itau!['kingui-aaaaaaaaaaaaaaaaaaaa']!
    expect(pair.onlyLocationIds).toBeUndefined()
    // El 30% de una sola sucursal no se le promete a toda la marca.
    expect(pair.creditDescription).toBe('10% con crédito en todos lados')
    expect(pair.offers).toHaveLength(2)
  })
})

describe('el texto para las pantallas que leen la forma de Bankos', () => {
  const made = (over: Partial<DiscountOffer>): DiscountOffer => ({
    id: 'x',
    bankId: 'itau',
    cardLabel: '',
    productIds: [],
    percentage: 20,
    extra: null,
    text: '20% en toda la tienda',
    kind: 'credit',
    days: null,
    daysConfirmed: true,
    startsAt: null,
    endsAt: null,
    branchScope: null,
    termsUrl: null,
    conditions: [],
    history: [],
    source: 'kingui',
    ...over,
  })

  it('sin ofertas no hay texto', () => {
    expect(legacyTextFor([])).toBeNull()
  })

  it('si el titular ya dice el número, va tal cual', () => {
    expect(legacyTextFor([made({})])).toBe('20% en toda la tienda')
    expect(legacyTextFor([made({ percentage: 12.5, text: '12,5% de ahorro' })])).toBe(
      '12,5% de ahorro'
    )
  })

  it('si el titular no dice el número, el número va adelante: nunca se lee de un texto que no lo trae', () => {
    expect(legacyTextFor([made({ text: 'Beneficio exclusivo' })])).toBe(
      '20% de descuento. Beneficio exclusivo'
    )
    // «120%» no es «20%».
    expect(legacyTextFor([made({ text: 'Hasta 120% de puntos' })])).toBe(
      '20% de descuento. Hasta 120% de puntos'
    )
    expect(legacyTextFor([made({ text: '' })])).toBe('20% de descuento')
  })

  it('varios porcentajes → «hasta» el mayor', () => {
    expect(
      legacyTextFor([made({ percentage: 15 }), made({ percentage: 25, text: 'Promo verano' })])
    ).toBe('Hasta 25% de descuento según la tarjeta. Promo verano')
  })

  it('sin porcentaje va lo que la fuente trae, sin repetirlo', () => {
    expect(legacyTextFor([made({ percentage: null, extra: '2x1', text: '2x1 en entradas' })])).toBe(
      '2x1 en entradas'
    )
    expect(legacyTextFor([made({ percentage: null, extra: '2x1', text: 'Los martes' })])).toBe(
      '2x1. Los martes'
    )
    expect(legacyTextFor([made({ percentage: null, extra: '2x1', text: '' })])).toBe('2x1')
    expect(legacyTextFor([made({ percentage: null, extra: null, text: '' })])).toBeNull()
  })

  it('un «2x1» junto a un porcentaje se dice una sola vez', () => {
    expect(legacyTextFor([made({ extra: '2x1', text: 'Promo aniversario' })])).toBe(
      '20% de descuento · 2x1. Promo aniversario'
    )
  })
})

describe('rubros: tabla explícita, lo desconocido a «Otros»', () => {
  const site = new Set<string>(DISCOUNT_CATEGORIES)

  it('toda etiqueta de las tablas cae en una categoría que el sitio tiene', () => {
    for (const target of Object.values(KINGUI_SUBCATEGORY_MAP)) expect(site.has(target)).toBe(true)
    for (const target of Object.values(KINGUI_CATEGORY_MAP)) expect(site.has(target)).toBe(true)
  })

  it('cubre los 16 rubros que publica la fuente (medidos el 19/12/2026)', () => {
    const measured = [
      'Gastronomía',
      'Otros',
      'Supermercados y mercados',
      'Moda y accesorios',
      'Salud y belleza',
      'Deco y hogar',
      'Librerías y educación',
      'Ópticas',
      'Deporte y bienestar',
      'Viajes y turismo',
      'Auto y transporte',
      'Entretenimiento',
      'Mascotas',
      'Jugueterías',
      'Tecnología',
      'Restaurantes',
    ]
    for (const category of measured) expect(KINGUI_CATEGORY_MAP[category]).toBeDefined()
  })

  it('el subrubro manda sobre el rubro', () => {
    const of = (category: string, subcategory: string | null) =>
      discountCategoryFor({
        category,
        subcategory,
        subcategories: subcategory ? [subcategory] : [],
      })
    expect(of('Gastronomía', 'Heladerías y dulces')).toBe('Heladerías')
    expect(of('Gastronomía', 'Cafés y panaderías')).toBe('Cafeterías')
    expect(of('Gastronomía', null)).toBe('Restaurantes')
    expect(of('Salud y belleza', 'Farmacias')).toBe('Farmacias')
    expect(of('Entretenimiento', 'Cines')).toBe('Cines')
  })

  it('sin subrubro, un rubro ambiguo no se adivina', () => {
    const of = (category: string) =>
      discountCategoryFor({ category, subcategory: null, subcategories: [] })
    expect(of('Salud y belleza')).toBe('Otros')
    expect(of('Entretenimiento')).toBe('Otros')
    expect(of('Librerías y educación')).toBe('Otros')
  })

  it('una etiqueta que la tabla no conoce va a «Otros», nunca a la que más se parece', () => {
    expect(
      discountCategoryFor({ category: 'Farmacias y afines', subcategory: 'Farmacia veterinaria' })
    ).toBe('Otros')
    expect(discountCategoryFor({ category: '', subcategory: null })).toBe('Otros')
  })

  it('un subrubro sin categoría propia cae en el rubro, no en «Otros» si el rubro alcanza', () => {
    expect(discountCategoryFor({ category: 'Deporte y bienestar', subcategory: 'Parques' })).toBe(
      'Deporte'
    )
  })
})

describe('la ficha oficial del emisor manda sobre dónde vale su beneficio', () => {
  // Farma con dos locales de Bankos, descontada por Itaú (Bankos) y por BBVA (Tengui).
  const withBbva = (over: Partial<KinguiBrandInput> = {}) =>
    brand({
      id: 'kingui-farma',
      bankosBrandId: 'farma',
      points: [],
      offers: [offer({ sourceId: 'bbva:1', bankId: 'bbva', cardLabel: 'BBVA' })],
      ...over,
    })

  it('un emisor que no incluye un local deja de valer ahí, aunque el par sea de Bankos', () => {
    const result = merge(
      bankos(),
      kingui(
        withBbva({
          officialExclusions: [{ bankId: 'itau', points: [[-56.2, -34.88]] }],
        })
      )
    )
    expect(result.data.bankBrands.itau!.farma!.onlyLocationIds).toEqual(['farma-1'])
    // El otro emisor sigue en los dos locales: el local no se oculta.
    expect(result.data.bankBrands.bbva!.farma!.onlyLocationIds).toBeUndefined()
    expect(result.data.brandLocations.farma).toEqual(['farma-1', 'farma-2'])
    expect(result.stats.officialScopedPairs).toBe(1)
    expect(result.stats.officialHiddenLocations).toBe(0)
  })

  it('un local que ningún emisor cubre sale de la marca', () => {
    const result = merge(
      bankos(),
      kingui(
        withBbva({
          officialExclusions: [
            { bankId: 'itau', points: [[-56.2, -34.88]] },
            { bankId: 'bbva', points: [[-56.20005, -34.88003]] },
          ],
        })
      )
    )
    expect(result.data.brandLocations.farma).toEqual(['farma-1'])
    expect(result.stats.officialHiddenLocations).toBe(1)
  })

  it('no modifica ningún objeto de Bankos', () => {
    const base = bankos()
    const before = JSON.stringify(base)
    merge(
      base,
      kingui(withBbva({ officialExclusions: [{ bankId: 'itau', points: [[-56.2, -34.88]] }] }))
    )
    expect(JSON.stringify(base)).toBe(before)
  })

  it('un punto lejos de todo local, un emisor desconocido o un punto inválido no cambian nada', () => {
    const result = merge(
      bankos(),
      kingui(
        withBbva({
          officialExclusions: [
            { bankId: 'itau', points: [[-56.21, -34.88]] },
            { bankId: 'nadie', points: [[-56.2, -34.88]] },
            {
              bankId: 'itau',
              points: [
                ['x', -34.88],
                [500, 0],
              ],
            },
            'basura',
          ],
        })
      )
    )
    expect(result.data.bankBrands.itau!.farma!.onlyLocationIds).toBeUndefined()
    expect(result.stats.officialScopedPairs).toBe(0)
  })

  it('un alcance que ya existía se achica, no se reemplaza por todos los locales', () => {
    const base = bankos()
    base.bankBrands.itau!.farma = { ...base.bankBrands.itau!.farma!, onlyLocationIds: ['farma-2'] }
    const result = merge(
      base,
      kingui(withBbva({ officialExclusions: [{ bankId: 'itau', points: [[-56.2, -34.88]] }] }))
    )
    expect(result.data.bankBrands.itau!.farma!.onlyLocationIds).toEqual([])
  })

  it('un local que agregó la ficha oficial lleva su origen, revisado', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          points: [
            {
              address: 'Gorlero 800, Punta del Este',
              longitude: -54.95,
              latitude: -34.96,
              official: { bankId: 'elpais', url: 'https://www.clubelpais.com.uy/comercio/x/' },
            },
            {
              address: 'Otro',
              longitude: -54.9,
              latitude: -34.9,
              official: { bankId: 'bbva', url: 'http://inseguro' },
            },
          ],
        })
      )
    )
    const ids = result.data.brandLocations['kingui-aaaaaaaaaaaaaaaaaaaa']!
    const official = ids.map(id => result.data.locations[id]!.official ?? null)
    expect(official).toEqual([
      { bankId: 'clubelpais', url: 'https://www.clubelpais.com.uy/comercio/x/' },
      null,
    ])
  })

  it('los departamentos de la ficha llegan a la marca', () => {
    const result = merge(
      bankos(),
      kingui(
        brand({
          officialListings: [
            {
              bankId: 'scotiabank',
              url: 'https://www.scotiabank.com.uy/beneficios#cafe nuevo',
              places: [],
              departments: ['Maldonado', 'Rocha', 3],
              chainWide: false,
              phone: null,
            },
          ],
        })
      )
    )
    expect(
      result.data.brands['kingui-aaaaaaaaaaaaaaaaaaaa']!.officialListings![0]!.departments
    ).toEqual(['Maldonado', 'Rocha'])
  })
})
