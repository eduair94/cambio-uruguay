import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CAR_PART_PIECES } from '../../utils/carPartsTaxonomy'
import {
  CAR_PARTS_MULTI_KEYS,
  CAR_PARTS_SEARCH_ALIASES,
  carPartsCarLine,
  carPartsClosedRaw,
  carPartsCoverageOf,
  carPartsFilterChips,
  carPartsFiltered,
  carPartsIndexableBrands,
  carPartsListInMemory,
  carPartsListLabel,
  carPartsLocation,
  carPartsNormalizeQuery,
  carPartsPiecePrices,
  carPartsPriceLine,
  carPartsPublicRow,
  carPartsQueryParams,
  carPartsQueryWithout,
  carPartsYearsLine,
  type CarPartMetaDoc,
  type CarPartStoredListing,
} from '../../utils/carPartsDirectory'
import { carPartsListingMark, carPartsQuickView } from '../../utils/carPartsQuickView'

const NOW = '2026-12-21T12:00:00.000Z'
const meta: CarPartMetaDoc = {
  docId: 'public',
  generatedAt: NOW,
  data: {
    total: 100,
    brands: [
      { slug: 'fiat', name: 'Fiat', count: 90 },
      { slug: 'lada', name: 'Lada', count: 10 },
    ],
    sources: [{ slug: 'gil', count: 95 }],
    runs: [
      { source: 'gil', ok: true, at: NOW },
      { source: 'mercadolibre', ok: false, at: NOW },
    ],
  },
}
let serial = 0
const part = (over: Partial<CarPartStoredListing> = {}): CarPartStoredListing => ({
  listingId: `gil-${++serial}`,
  kind: 'pieza',
  source: 'gil',
  sellerName: 'Autopartes Gil',
  title: 'Óptica delantera izquierda Fiat Uno 2015',
  url: 'https://autopartesgil.com/producto/1',
  image: null,
  system: 'iluminacion',
  piece: null,
  side: 'izquierdo',
  position: 'delantero',
  condition: 'usado',
  price: 3000,
  currency: 'UYU',
  priceUyu: 3000,
  brandSlug: 'fiat',
  brand: 'Fiat',
  modelSlugs: ['fiat-uno'],
  modelNames: ['Uno'],
  modelLabel: 'UNO',
  yearFrom: 2010,
  yearTo: 2016,
  oem: null,
  department: 'Montevideo',
  words: ['optica', 'delantera', 'izquierda', 'fiat', 'uno', '2015'],
  priced: over.priceUyu === null ? 0 : 1,
  firstSeen: '2026-12-20T00:00:00.000Z',
  freshUntil: '2026-12-30T00:00:00.000Z',
  ...over,
})
const list = (rows: CarPartStoredListing[], query: Record<string, string> = {}) =>
  carPartsListInMemory(rows, meta, carPartsNormalizeQuery(query), NOW)

describe('la consulta y su dirección', () => {
  it('la marca vive en la ruta y el resto en la query', () => {
    const query = carPartsNormalizeQuery({ marca: 'fiat', modelo: 'fiat-uno', anio: '2015' })
    expect(carPartsLocation(query)).toEqual({
      path: '/repuestos-de-autos-uruguay/fiat',
      query: { modelo: 'fiat-uno', anio: '2015' },
    })
    expect(carPartsLocation(carPartsNormalizeQuery({})).path).toBe('/repuestos-de-autos-uruguay')
  })

  it('de lo cerrado sólo hay autos por partes, pida lo que pida la dirección', () => {
    for (const tipo of [undefined, 'repuestos', 'x'])
      expect(carPartsNormalizeQuery(carPartsClosedRaw({ marca: 'fiat', tipo }))).toMatchObject({
        tipo: 'vehiculos',
        marca: 'fiat',
      })
  })

  it('ida y vuelta por la URL', () => {
    const query = carPartsNormalizeQuery({
      q: 'optica',
      marca: 'fiat',
      sistema: 'frenos',
      estado: 'usado',
      precioMin: '1000',
      orden: 'precio_asc',
      pagina: '3',
    })
    expect(carPartsNormalizeQuery(carPartsQueryParams(query))).toEqual(query)
  })

  it('un modelo de otra marca, un año imposible y un valor inventado se descartan', () => {
    const query = carPartsNormalizeQuery({
      marca: 'fiat',
      modelo: 'ford-ka',
      anio: '1890',
      estado: 'roto',
      pieza: 'no-existe',
    })
    expect(query).toMatchObject({ modelo: '', anio: null, estado: '', pieza: '' })
  })

  it('los filtros de lista aceptan varios valores, en una sola URL y sin repetir', () => {
    const query = carPartsNormalizeQuery({
      marca: 'fiat',
      modelo: 'fiat-uno,ford-ka,FIAT-PALIO,fiat-uno',
      sistema: ['frenos', 'carroceria'],
      estado: 'nuevo,roto,usado',
      vendedor: 'aler,gil',
    })
    expect(query).toMatchObject({
      modelo: 'fiat-palio,fiat-uno',
      sistema: 'carroceria,frenos',
      estado: 'usado,nuevo',
      vendedor: 'gil,aler',
    })
    expect(carPartsNormalizeQuery(carPartsQueryParams(query))).toEqual(query)
  })

  it('con partes del auto elegidas, sólo quedan las piezas de esas partes', () => {
    const pieza = 'puerta,capot,faro-delantero'
    const kept = (sistema: string) => carPartsNormalizeQuery({ sistema, pieza }).pieza.split(',')
    expect(kept('').sort()).toEqual(['capot', 'faro-delantero', 'puerta'])
    expect(kept('carroceria').sort()).toEqual(['capot', 'puerta'])
    expect(kept('iluminacion')).toEqual(['faro-delantero'])
    expect(kept('carroceria,iluminacion')).toHaveLength(3)
    expect(kept('frenos')).toEqual([''])
  })

  it('una marca sola no es un filtro; un modelo sí', () => {
    expect(carPartsFiltered(carPartsNormalizeQuery({ marca: 'fiat' }))).toBe(false)
    expect(carPartsFiltered(carPartsNormalizeQuery({ marca: 'fiat', orden: 'precio_asc' }))).toBe(
      false
    )
    expect(carPartsFiltered(carPartsNormalizeQuery({ marca: 'fiat', modelo: 'fiat-uno' }))).toBe(
      true
    )
    expect(carPartsFiltered(carPartsNormalizeQuery({ pagina: '2' }))).toBe(true)
  })

  it('un auto por partes suelta los filtros de pieza', () => {
    const query = carPartsNormalizeQuery({ tipo: 'vehiculos', estado: 'usado', precioMax: '900' })
    expect(query).toMatchObject({ estado: '', precioMax: null, orden: 'recientes' })
  })

  it('sacar la marca saca también su modelo', () => {
    const query = carPartsNormalizeQuery({ marca: 'fiat', modelo: 'fiat-uno', pagina: '4' })
    const chip = carPartsFilterChips(query)[0]!
    expect(carPartsQueryWithout(query, chip.keys)).toMatchObject({
      marca: '',
      modelo: '',
      pagina: 1,
    })
  })
})

describe('qué avisos cumplen', () => {
  it('por año entra el que lo cubre y el que no declara años, no el de otros años', () => {
    const covers = part()
    const silent = part({ yearFrom: null, yearTo: null })
    const other = part({ yearFrom: 1998, yearTo: 2001 })
    const found = list([covers, silent, other], { anio: '2015' }).items.map(row => row.listingId)
    expect(found.sort()).toEqual([covers.listingId, silent.listingId].sort())
  })

  it('«desde 2012» cubre los años que siguen y no los anteriores', () => {
    const open = part({ yearFrom: 2012, yearTo: null })
    expect(list([open], { anio: '2019' }).total).toBe(1)
    expect(list([open], { anio: '2010' }).total).toBe(0)
    expect(carPartsYearsLine(open)).toBe('Desde 2012')
  })

  it('la palabra del mostrador encuentra la pieza aunque el aviso la nombre distinto', () => {
    const rows = [
      part({ piece: 'faro-delantero', words: ['semioptica', 'baic'] }),
      part({ piece: 'puerta', words: ['puerta', 'baic'] }),
    ]
    expect(list(rows, { q: 'óptica baic' }).total).toBe(1)
    expect(list(rows, { q: 'opticas' }).total).toBe(1)
    expect(list(rows, { q: 'óptica fiat' }).total).toBe(0)
  })

  it('cada sinónimo lleva a una pieza que existe', () => {
    const known = new Set(CAR_PART_PIECES.map(piece => piece.slug))
    for (const alias of CAR_PARTS_SEARCH_ALIASES)
      expect(alias.pieces.filter(piece => !known.has(piece))).toEqual([])
  })

  it('busca por comienzo de palabra, sin tildes y en plural', () => {
    const rows = [part(), part({ words: ['puerta', 'fiat'] })]
    expect(list(rows, { q: 'Ópticas' }).total).toBe(1)
    expect(list(rows, { q: 'opti fiat' }).total).toBe(1)
    expect(list(rows, { q: 'puerta de fiat' }).total).toBe(1)
    expect(list(rows, { q: 'embrague' }).total).toBe(0)
  })

  it('con varias opciones entra el que cumple cualquiera, y los filtros se suman entre sí', () => {
    const rows = [
      part({ piece: 'puerta', modelSlugs: ['fiat-uno', 'fiat-palio'] }),
      part({ piece: 'capot', modelSlugs: ['fiat-siena'], source: 'aler' }),
      part({ piece: 'capot', modelSlugs: ['fiat-punto'] }),
      part({ piece: 'faro-delantero', modelSlugs: ['fiat-uno'] }),
    ]
    expect(list(rows, { pieza: 'puerta,capot' }).total).toBe(3)
    expect(list(rows, { marca: 'fiat', modelo: 'fiat-palio,fiat-siena' }).total).toBe(2)
    expect(
      list(rows, { marca: 'fiat', modelo: 'fiat-uno,fiat-siena', pieza: 'puerta,capot' }).total
    ).toBe(2)
    expect(list(rows, { vendedor: 'gil,aler' }).total).toBe(4)
  })

  it('un número OEM se encuentra aunque se escriba con guiones', () => {
    const rows = [part({ words: ['modulo', '0265800555'] }), part()]
    expect(list(rows, { q: '0265-800-555' }).total).toBe(1)
  })

  it('una expresión escrita en el buscador no rompe ni abre la búsqueda', () => {
    expect(list([part()], { q: '.*(' }).status).toBe('ok')
    expect(list([part()], { q: 'xx.*' }).total).toBe(0)
  })

  it('un auto por partes que Facebook da por vendido no se muestra', () => {
    const sold = { ...part({ kind: 'vehiculo' }), unavailable: { state: 'sold', since: NOW } }
    expect(list([sold], { tipo: 'vehiculos' }).total).toBe(0)
    expect(list([part({ kind: 'vehiculo' })], { tipo: 'vehiculos' }).total).toBe(1)
  })

  it('un aviso vencido no se muestra', () => {
    expect(list([part({ freshUntil: '2026-12-20T00:00:00.000Z' })]).total).toBe(0)
  })

  it('piezas y autos por partes no se mezclan, y cada uno cuenta al otro', () => {
    const rows = [part(), part({ kind: 'vehiculo' })]
    expect(list(rows).items.map(row => row.kind)).toEqual(['pieza'])
    expect(list(rows, { tipo: 'vehiculos' }).items.map(row => row.kind)).toEqual(['vehiculo'])
    expect(list(rows).facets.kinds.map(row => row.count)).toEqual([1, 1])
  })

  it('al ordenar por precio salen los que no lo publican', () => {
    const rows = [part({ priceUyu: 5000 }), part({ priceUyu: null, price: null }), part()]
    expect(list(rows).total).toBe(3)
    expect(list(rows, { orden: 'precio_asc' }).items.map(row => row.priceUyu)).toEqual([3000, 5000])
  })

  it('en «Más recientes» el que no dice cuánto cuesta va después, aunque sea más nuevo', () => {
    const rows = [
      part({
        title: 'nuevo sin precio',
        priceUyu: null,
        price: null,
        firstSeen: '2026-12-21T00:00:00.000Z',
      }),
      part({ title: 'viejo', firstSeen: '2026-12-18T00:00:00.000Z' }),
      part({ title: 'nuevo', firstSeen: '2026-12-20T00:00:00.000Z' }),
    ]
    expect(list(rows).items.map(row => row.title)).toEqual(['nuevo', 'viejo', 'nuevo sin precio'])
  })

  it('un rango de precio no trae los avisos sin precio', () => {
    const rows = [part({ priceUyu: null, price: null }), part()]
    expect(list(rows, { precioMax: '4000' }).total).toBe(1)
  })
})

describe('facetas', () => {
  it('cada una se cuenta sin su propio filtro', () => {
    const rows = [
      part(),
      part({ brandSlug: 'ford', brand: 'Ford', modelSlugs: ['ford-ka'], modelNames: ['Ka'] }),
    ]
    const { facets, total } = list(rows, { marca: 'fiat' })
    expect(total).toBe(1)
    expect(facets.brands.map(row => row.label).sort()).toEqual(['Fiat', 'Ford'])
  })

  it('los modelos sólo dentro de una marca, y una pieza cuenta en cada modelo que nombra', () => {
    const rows = [part({ modelSlugs: ['fiat-uno', 'fiat-palio'], modelNames: ['Uno', 'Palio'] })]
    expect(list(rows).facets.models).toEqual([])
    expect(
      list(rows, { marca: 'fiat' })
        .facets.models.map(row => row.label)
        .sort()
    ).toEqual(['Palio', 'Uno'])
  })
})

describe('cobertura y marcas', () => {
  it('una fuente que no se pudo leer figura sin fecha', () => {
    const coverage = carPartsCoverageOf(meta)!
    expect(coverage.sources).toEqual([
      { id: 'gil', listings: 95, ok: true, lastReadAt: NOW },
      { id: 'mercadolibre', listings: 0, ok: false, lastReadAt: null },
    ])
  })

  it('sin documento del job no hay cobertura', () => {
    expect(carPartsCoverageOf(null)).toBeNull()
    expect(carPartsListInMemory([], null, carPartsNormalizeQuery({}), NOW).status).toBe('preparing')
  })

  it('sólo las marcas con avisos de sobra van a los buscadores', () => {
    expect(carPartsIndexableBrands(carPartsCoverageOf(meta)!.brands).map(row => row.value)).toEqual(
      ['fiat']
    )
  })
})

describe('precio típico por pieza', () => {
  const rows = (condition: 'usado' | 'nuevo', prices: Array<number | null>) =>
    prices.map(priceUyu => ({ piece: 'puerta', condition, priceUyu }))

  it('usado y nuevo por separado, y con menos de cinco precios ninguna cifra', () => {
    const [door] = carPartsPiecePrices([
      ...rows('usado', [1000, 2000, 3000, 4000, 90_000]),
      ...rows('nuevo', [9000, 9000, 9000, 9000]),
    ])
    expect(door).toMatchObject({ count: 9, usedMedian: 3000, newMedian: null })
  })

  it('un aviso sin precio cuenta como aviso y no como precio', () => {
    const [door] = carPartsPiecePrices(rows('usado', [1000, 2000, 3000, 4000, null]))
    expect(door).toMatchObject({ count: 5, usedMedian: null })
  })
})

describe('lo que dice la tarjeta', () => {
  it('precio en su moneda, y «A consultar» sin precio', () => {
    expect(carPartsPriceLine(part()).main).toBe('$\u00A03.000')
    expect(carPartsPriceLine(part({ price: 100, currency: 'USD', priceUyu: 4000 }))).toEqual({
      main: 'US$\u00A0100',
      pesos: '≈ $\u00A04.000',
    })
    expect(carPartsPriceLine(part({ price: null, priceUyu: null })).main).toBe('A consultar')
  })

  it('auto y años; sin modelo reconocido, lo que escribió la fuente', () => {
    expect(carPartsCarLine(part())).toBe('Fiat Uno')
    expect(carPartsCarLine(part({ modelNames: [], modelLabel: 'Tempra' }))).toBe('Fiat Tempra')
    expect(carPartsCarLine(part({ modelNames: [], modelLabel: null }))).toBe('Fiat')
    expect(carPartsYearsLine(part())).toBe('2010 a 2016')
    expect(carPartsYearsLine(part({ yearFrom: null, yearTo: null }))).toBe('')
  })

  it('el nombre de la lista dice la pieza y el auto', () => {
    const query = { marca: 'fiat', sistema: 'frenos' }
    expect(
      carPartsListLabel(carPartsNormalizeQuery(query), list([part()], { marca: 'fiat' }).facets)
    ).toBe('Frenos · Fiat')
    expect(carPartsListLabel(carPartsNormalizeQuery({}))).toBe('Repuestos')
  })

  it('varias opciones de un filtro son una sola ficha', () => {
    const query = carPartsNormalizeQuery({
      marca: 'fiat',
      modelo: 'fiat-uno,fiat-palio',
      pieza: 'puerta,capot',
      estado: 'usado,nuevo',
      lado: 'izquierdo,derecho',
      vendedor: 'gil,aler',
    })
    const { facets } = list(
      [part({ modelSlugs: ['fiat-uno', 'fiat-palio'], modelNames: ['Uno', 'Palio'] })],
      { marca: 'fiat' }
    )
    const labels = carPartsFilterChips(query, facets).map(chip => chip.label)
    expect(labels).toContain('Palio o Uno')
    expect(labels).toContain('Usados o Nuevos')
    expect(labels).toContain('Lado izquierdo o derecho')
    expect(labels).toContain('Autopartes Gil o Grupo Aler')
    expect(labels).toHaveLength(6)
    expect(carPartsListLabel(query, facets)).toContain('Fiat Palio o Uno')
  })

  it('en el panel, cada filtro de lista usa el control de varias opciones', () => {
    const panel = readFileSync(
      fileURLToPath(new URL('../../components/repuestos/Filters.vue', import.meta.url)),
      'utf8'
    )
    for (const field of CAR_PARTS_MULTI_KEYS) {
      const at = panel.indexOf(`v-model="draft.${field}"`)
      expect(panel.slice(panel.lastIndexOf('<', at), at), field).toMatch(/^<DirectoryManySelect\b/)
    }
  })

  it('la vista rápida lleva al aviso original y avisa cuando no hay años', () => {
    const view = carPartsQuickView(part({ yearFrom: null, yearTo: null }))
    expect(view.detailTo).toBeNull()
    expect(view.externalLabel).toBe('Ver en Autopartes Gil')
    expect(JSON.stringify(view.facts)).toContain('El aviso no los declara')
    expect(carPartsListingMark(part()).href).toContain('autopartesgil.com')
  })

  it('una foto firmada vencida no viaja', () => {
    const image = 'https://scontent.fbcdn.net/a.jpg?oe=60000000'
    expect(carPartsPublicRow(part({ image }), Date.parse(NOW)).image).toBeNull()
  })
})
