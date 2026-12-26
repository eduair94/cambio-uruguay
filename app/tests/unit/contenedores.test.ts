import { describe, expect, it } from 'vitest'
import {
  CONTENEDOR_PER_PAGE,
  type ContenedorListing,
  type ContenedorMetaDoc,
  contenedorBoxAnswer,
  contenedorChips,
  contenedorEmpty,
  contenedorFresh,
  contenedorHomeAnswer,
  contenedorList,
  contenedorNormalize,
  contenedorParams,
  contenedorPriceLine,
  contenedorPriceTiles,
  contenedorPristine,
  contenedorRentAnswer,
  contenedorSpecs,
  contenedorUsdPerM2,
  contenedorWithout,
} from '../../utils/contenedores'
import { contenedorListingMark, contenedorQuickView } from '../../utils/contenedoresQuickView'

const row = (over: Partial<ContenedorListing> = {}): ContenedorListing => ({
  listingId: 'ml:1',
  kind: 'casa',
  op: 'venta',
  source: 'mercadolibre',
  sellerKey: 'ml:9',
  sellerName: 'Vendedor',
  officialStore: false,
  title: 'Casa contenedor 1 dormitorio 30 m2',
  url: 'https://articulo.mercadolibre.com.uy/MLU-1',
  image: null,
  price: 15_000,
  currency: 'USD',
  priceUsd: 15_000,
  currencyInferred: false,
  fromPrice: false,
  plusVat: false,
  department: 'Canelones',
  neighborhood: null,
  location: 'Canelones',
  firstSeen: '2026-12-26',
  feet: 40,
  modules: null,
  highCube: false,
  state: null,
  oneTrip: false,
  m2: 30,
  bedrooms: 1,
  bathrooms: 1,
  uses: [],
  insulated: true,
  equipped: false,
  financing: false,
  delivery: false,
  unfinished: false,
  land: null,
  sited: false,
  ...over,
})
const box = (over: Partial<ContenedorListing> = {}) =>
  row({
    kind: 'maritimo',
    title: 'Contenedor marítimo 20 pies',
    price: 1_800,
    priceUsd: 1_800,
    feet: 20,
    m2: null,
    bedrooms: null,
    bathrooms: null,
    insulated: false,
    ...over,
  })

const ROWS = [
  row(),
  row({ listingId: 'ml:2', bedrooms: 2, price: 20_000, priceUsd: 20_000, department: 'Rocha' }),
  row({
    listingId: 'st:1',
    source: 'store',
    sellerKey: 'multicontainer',
    sellerName: 'Multicontainer',
    bedrooms: 0,
    feet: 20,
    m2: 15,
    price: 9_000,
    priceUsd: 9_000,
    fromPrice: true,
    plusVat: true,
    department: null,
    equipped: true,
  }),
  row({
    listingId: 'fb:1',
    source: 'facebook',
    op: 'alquiler',
    price: 14_000,
    currency: 'UYU',
    priceUsd: 350,
  }),
  row({ listingId: 'ml:3', price: 90_000, priceUsd: 90_000, land: true }),
  box({ listingId: 'ml:4' }),
  box({ listingId: 'ml:5', feet: 40, highCube: true, price: 3_200, priceUsd: 3_200 }),
]
const summary = (over: Partial<ContenedorMetaDoc['summary'][number]>) => ({
  kind: 'casa' as const,
  op: 'venta' as const,
  dim: 'total' as const,
  key: 'total',
  label: 'Todos',
  medianUsd: 15_000,
  p25Usd: 9_000,
  p75Usd: 20_000,
  minUsd: 6_900,
  n: 12,
  ...over,
})
const META: ContenedorMetaDoc = {
  key: 'contenedores-uruguay',
  generatedAt: '2026-12-26T23:20:00.000Z',
  usdUyu: 40,
  listings: ROWS.length,
  counts: {},
  runs: [{ key: 'mercadolibre', ok: true, listings: 5, note: 'interno' }],
  summary: [
    summary({}),
    summary({ dim: 'dormitorios', key: '1', label: '1 dormitorio' }),
    summary({ op: 'alquiler', medianUsd: 380, p25Usd: 350, p75Usd: 420 }),
    summary({ kind: 'maritimo', dim: 'tamano', key: '20', label: '20 pies', medianUsd: 1_800 }),
  ],
  freshDays: 3,
}
const list = (raw: Record<string, unknown> = {}, scope: 'casas' | 'contenedores' = 'casas') =>
  contenedorList(ROWS, META, contenedorNormalize(raw), scope)
const ids = (raw: Record<string, unknown>, scope?: 'casas' | 'contenedores') =>
  list(raw, scope).items.map(item => item.listingId)

describe('las dos páginas', () => {
  it('ningún aviso está en las dos y entre las dos están todos', () => {
    const homes = ids({})
    const boxes = ids({}, 'contenedores')
    expect(homes.filter(id => boxes.includes(id))).toEqual([])
    expect([...homes, ...boxes].sort()).toEqual(ROWS.map(item => item.listingId).sort())
  })

  it('las cifras y las empresas son las de su página, sin las notas del job', () => {
    const { coverage, companies } = list({}, 'contenedores')
    expect(coverage!.summary.map(item => item.kind)).toEqual(['maritimo'])
    expect(coverage!.runs).toEqual([{ key: 'mercadolibre', ok: true, listings: 5 }])
    expect(companies).toEqual([])
    expect(list().companies.map(item => item.listingId)).toEqual(['st:1'])
  })
})

describe('filtros', () => {
  it('acepta varias opciones y lo que el aviso no dice no cumple ninguna', () => {
    expect(ids({ dormitorios: '0,2' })).toEqual(['st:1', 'ml:2'])
    expect(ids({ terreno: 'sin' })).toEqual([])
    expect(ids({ departamento: 'Rocha,Canelones', op: 'venta', terreno: 'nodice' })).toEqual([
      'ml:1',
      'ml:2',
    ])
    expect(ids({ vende: 'multicontainer' })).toEqual(['st:1'])
    expect(ids({ tamano: '40', incluye: 'highcube' }, 'contenedores')).toEqual(['ml:5'])
  })

  it('«Tiene que incluir» exige todo lo elegido', () => {
    expect(ids({ incluye: 'aislado,equipado' })).toEqual(['st:1'])
  })

  it('una venta nunca queda detrás de un alquiler por ser más cara', () => {
    expect(ids({}).at(-1)).toBe('fb:1')
    expect(ids({ orden: 'precio_desc' })[0]).toBe('ml:3')
    expect(ids({ orden: 'precio_desc' }).at(-1)).toBe('fb:1')
  })

  it('el orden por m² no deja vacía una lista que no tiene ese precio', () => {
    expect(contenedorNormalize({ op: 'alquiler', orden: 'm2' }).orden).toBe('precio_asc')
    expect(contenedorNormalize({ terreno: 'con', orden: 'm2' }).orden).toBe('precio_asc')
    expect(ids({ op: 'alquiler', orden: 'm2' })).toEqual(['fb:1'])
  })

  it('el precio por m² sale sólo de ventas sin terreno', () => {
    expect(contenedorUsdPerM2(row({ sited: true }))).toBeNull()
    expect(contenedorUsdPerM2(ROWS[0]!)).toBe(500)
    expect(contenedorUsdPerM2(ROWS[3]!)).toBeNull()
    expect(contenedorUsdPerM2(ROWS[4]!)).toBeNull()
    expect(ids({ orden: 'm2' })).toEqual(['ml:1', 'st:1', 'ml:2'])
  })

  it('el conteo de cada opción es lo que queda al elegirla', () => {
    const query = { op: 'venta' }
    for (const facet of list(query).facets.dormitorios)
      expect(facet.title).toBe(
        `${facet.label} (${list({ ...query, dormitorios: facet.value }).total})`
      )
    for (const facet of list({ incluye: 'aislado' }).facets.incluye)
      expect(facet.title).toBe(
        `${facet.label} (${list({ incluye: `aislado,${facet.value}` }).total})`
      )
  })

  it('con el orden por m², alquilar sigue siendo una opción y su conteo es el que queda', () => {
    const rent = list({ orden: 'm2' }).facets.op.find(facet => facet.value === 'alquiler')
    expect(rent?.title).toBe(`${rent?.label} (${list({ orden: 'm2', op: 'alquiler' }).total})`)
  })

  it('pagina de a veinticuatro sin repetir', () => {
    const many = Array.from({ length: 30 }, (_, at) => row({ listingId: `ml:${100 + at}` }))
    const page = (pagina: string) =>
      contenedorList(many, META, contenedorNormalize({ pagina }), 'casas').items
    expect(page('1')).toHaveLength(CONTENEDOR_PER_PAGE)
    expect(new Set([...page('1'), ...page('2')].map(item => item.listingId)).size).toBe(30)
  })
})

describe('la dirección', () => {
  it('ida y vuelta, y basura fuera', () => {
    const raw = { op: 'venta', tipo: 'casa', precioMaxUsd: '500', orden: 'm2', pagina: '2' }
    expect(contenedorParams(contenedorNormalize(raw))).toEqual(raw)
    expect(contenedorPristine(contenedorNormalize({ op: 'x', orden: 'y', utm_source: 'a' }))).toBe(
      true
    )
    expect(contenedorPristine(contenedorNormalize({ pagina: '2' }))).toBe(false)
  })

  it('sacar un chip vuelve a la primera página', () => {
    const query = contenedorNormalize({ op: 'venta', m2Min: '15', m2Max: '30', pagina: '3' })
    const chip = contenedorChips(query).find(item => item.keys.includes('m2Min'))!
    expect(chip.label).toBe('15 a 30 m²')
    expect(contenedorParams(contenedorWithout(query, chip.keys))).toEqual({ op: 'venta' })
  })
})

describe('lo que se lee', () => {
  it('el precio dice desde, por mes, IVA y la otra moneda', () => {
    expect(contenedorPriceLine(ROWS[2]!)).toEqual({
      main: 'Desde US$\u00A09.000',
      notes: ['+ IVA'],
    })
    expect(contenedorPriceLine(ROWS[3]!)).toEqual({
      main: '$\u00A014.000',
      notes: ['por mes', 'unos US$\u00A0350'],
    })
  })

  it('una superficie deducida del tamaño de la caja va con ≈', () => {
    expect(contenedorSpecs(row({ m2: null, modules: 2 }))).toContain('≈ 60 m²')
    expect(contenedorSpecs(row())).toContain('30 m²')
  })

  it('cada cifra lleva a la lista filtrada y dice si es la que se está viendo', () => {
    const tiles = contenedorPriceTiles(list().coverage, contenedorNormalize({}))
    expect(tiles.map(tile => [tile.label, tile.params])).toEqual([
      ['1 dormitorio', { op: 'venta', dormitorios: '1' }],
      ['Casa, alquiler por mes', { op: 'alquiler' }],
    ])
    const active = contenedorPriceTiles(
      list().coverage,
      contenedorNormalize({ op: 'venta', dormitorios: '1' })
    )
    expect(active.map(tile => tile.active)).toEqual([true, false])
  })

  it('las respuestas llevan la cifra y la fecha, o ninguna cifra', () => {
    expect(contenedorHomeAnswer(list().coverage)).toMatch(/1 dormitorio, US\$.15\.000.*12 avisos/)
    expect(contenedorHomeAnswer(list().coverage)).toContain('26 de diciembre de 2026')
    const boxes = list({}, 'contenedores').coverage
    expect(contenedorBoxAnswer(boxes, 20)).toMatch(/US\$.1\.800/)
    for (const answer of [
      contenedorHomeAnswer(null),
      contenedorBoxAnswer(boxes, 40),
      contenedorRentAnswer(null),
    ])
      expect(answer).not.toContain('US$')
  })

  it('la vista rápida nombra el aviso original y el alquiler', () => {
    const view = contenedorQuickView(ROWS[3]!)
    expect(view.subtitle).toBe('Casa contenedor · En alquiler')
    expect(view.externalHref).toBe(ROWS[3]!.url)
    expect(view.priceNote).toContain('por mes')
    expect(contenedorListingMark(ROWS[3]!)).toMatchObject({ key: 'fb:1', href: ROWS[3]!.url })
  })
})

describe('sin datos', () => {
  it('lee sólo filas vigentes, sin precio dudoso ni vendidas', () => {
    expect(contenedorFresh('2026-12-26', 3)).toEqual({
      lastSeen: { $gte: '2026-12-23' },
      suspect: false,
      unavailable: null,
    })
  })

  it('sin corrida la página lo dice y no inventa un conteo', () => {
    const query = contenedorNormalize({})
    expect(contenedorList([], null, query, 'casas').status).toBe('preparing')
    expect(contenedorEmpty(query, 'unavailable')).toMatchObject({ total: 0, coverage: null })
  })
})
