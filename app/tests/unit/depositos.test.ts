import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEPOSITO_PER_PAGE,
  DEPOSITO_SIZE_RANGE,
  type DepositoMetaDoc,
  type StoredDeposito,
  depositoChips,
  depositoEmpty,
  depositoList,
  depositoNormalize,
  depositoOpOf,
  depositoParams,
  depositoPlace,
  depositoPriceAnswer,
  depositoPriceLine,
  depositoPriceTiles,
  depositoPristine,
  depositoSpecs,
  depositoTotalAnswer,
  depositoWithout,
  depositoWords,
} from '../../utils/depositos'
import { depositoListingMark, depositoQuickView } from '../../utils/depositosQuickView'

const TODAY = '2026-12-26'
const row = (over: Partial<StoredDeposito> = {}): StoredDeposito => ({
  listingId: 'infocasas:1',
  op: 'alquiler',
  kind: 'galpon',
  source: 'infocasas',
  url: 'https://www.infocasas.com.uy/galpon/1',
  title: 'Galpón en alquiler en Aguada',
  description: 'Galpón con oficina y portón para camiones.',
  image: 'https://example.com/a.webp',
  images: ['https://example.com/a.webp'],
  price: 1_500,
  currency: 'USD',
  priceUsd: 1_500,
  perM2: false,
  plusVat: false,
  expensesUsd: null,
  m2: 300,
  landM2: null,
  usdM2: 5,
  department: 'Montevideo',
  place: 'Aguada',
  within: null,
  sellerName: 'Inmobiliaria',
  ownerDirect: false,
  others: [],
  publishedAt: '2026-12-20',
  since: '2026-12-20',
  firstSeen: '2026-12-26',
  trucks: true,
  office: true,
  bathroom: null,
  changingRoom: null,
  guard: null,
  alarm: null,
  threePhase: null,
  dock: null,
  yard: null,
  mezzanine: null,
  hoist: null,
  coldRoom: null,
  fire: null,
  parking: null,
  park: null,
  brandNew: null,
  toRefurbish: null,
  tenant: null,
  heightM: null,
  lastSeen: TODAY,
  ...over,
})
const ROWS = [
  row(),
  row({
    listingId: 'infocasas:2',
    kind: 'deposito',
    place: 'Unión',
    m2: 900,
    price: 3_600,
    priceUsd: 3_600,
    usdM2: 4,
    trucks: null,
    heightM: 8,
    publishedAt: '2026-10-01',
    since: '2026-10-01',
    others: [{ source: 'casasweb', url: 'https://example.com/2' }],
  }),
  row({
    listingId: 'casasweb:3',
    source: 'casasweb',
    department: 'Canelones',
    place: 'Pando',
    price: null,
    priceUsd: null,
    usdM2: null,
    m2: 2_000,
    office: false,
    publishedAt: null,
    since: null,
  }),
  row({
    listingId: 'infocasas:4',
    op: 'venta',
    price: 200_000,
    priceUsd: 200_000,
    usdM2: 667,
    tenant: true,
  }),
  row({ listingId: 'infocasas:5', lastSeen: '2026-12-20' }),
]
const size = (over: Partial<DepositoMetaDoc['summary'][number]> = {}) => ({
  op: 'alquiler' as const,
  size: '400',
  label: '151 a 400 m²',
  usdM2: { p25: 4.1, median: 5.3, p75: 7.1 },
  usd: { p25: 1_100, median: 1_500, p75: 1_998 },
  n: 40,
  ...over,
})
const META: DepositoMetaDoc = {
  generatedAt: '2026-12-26T22:55:11.247Z',
  runs: [{ key: 'infocasas', ok: true, listings: 5, note: 'interno' }],
  summary: [
    size({ size: 'total', label: 'Todos' }),
    size(),
    size({ op: 'venta', usdM2: { p25: 700, median: 855, p75: 990 } }),
  ],
  zones: [
    { op: 'alquiler', department: 'Montevideo', place: 'Aguada', usdM2: 5.1, m2: 400, n: 9 },
    { op: 'venta', department: 'Montevideo', place: 'Unión', usdM2: 700, m2: 600, n: 8 },
  ],
  freshDays: 3,
}
const texts = (rows: readonly StoredDeposito[]) =>
  new Map(rows.map(item => [item.listingId, depositoWords(item)]))
const search = (raw: Record<string, unknown>, op: 'alquiler' | 'venta' = 'alquiler', rows = ROWS) =>
  depositoList({ rows, texts: texts(rows), meta: META }, depositoNormalize(raw), op, TODAY)
const ids = (raw: Record<string, unknown>, op: 'alquiler' | 'venta' = 'alquiler') =>
  search(raw, op).items.map(item => item.listingId)

describe('la lista', () => {
  it('nunca mezcla un alquiler con una venta ni muestra lo que dejó de verse', () => {
    expect(ids({}).sort()).toEqual(['casasweb:3', 'infocasas:1', 'infocasas:2'])
    expect(ids({}, 'venta')).toEqual(['infocasas:4'])
    expect(search({}).items[0]).not.toHaveProperty('lastSeen')
  })

  it('dos zonas son alternativas y dos comodidades son exigencias', () => {
    expect(ids({ zona: 'Aguada,Unión' })).toHaveLength(2)
    expect(ids({ carga: 'camiones' }).sort()).toEqual(['casasweb:3', 'infocasas:1'])
    expect(ids({ carga: 'camiones', comodidades: 'oficina' })).toEqual(['infocasas:1'])
  })

  it('lo que el aviso no dice no cumple el filtro', () => {
    expect(ids({ alturaMin: '6' })).toEqual(['infocasas:2'])
    expect(ids({ precioMax: '9000' })).not.toContain('casasweb:3')
    expect(ids({ condicion: 'conprecio' })).not.toContain('casasweb:3')
  })

  it('una propiedad en dos portales cumple los dos', () => {
    expect(ids({ fuente: 'casasweb' }).sort()).toEqual(['casasweb:3', 'infocasas:2'])
  })

  it('busca en el texto sin tildes y con todas las palabras', () => {
    expect(ids({ q: 'GALPON union' })).toEqual(['infocasas:2'])
    expect(ids({ q: 'galpón parrillero' })).toEqual([])
  })

  it('ordena por precio, por m² y por tamaño, y lo que no tiene el dato va al final', () => {
    expect(ids({ orden: 'precio_asc' })).toEqual(['infocasas:1', 'infocasas:2', 'casasweb:3'])
    expect(ids({ orden: 'm2_asc' })).toEqual(['infocasas:2', 'infocasas:1', 'casasweb:3'])
    expect(ids({ orden: 'grande' })[0]).toBe('casasweb:3')
    // Uno sin fecha no pasa por nuevo.
    expect(ids({})).toEqual(['infocasas:1', 'infocasas:2', 'casasweb:3'])
    expect(ids({ dias: '30' })).toEqual(['infocasas:1'])
  })

  it('cada faceta de alternativas se cuenta sin su propio filtro', () => {
    const { facets } = search({ tipo: 'deposito' })
    expect(facets.tipo.map(item => item.title)).toEqual(['Galpones (2)', 'Depósitos (1)'])
    expect(facets.zona.map(item => item.value)).toEqual(['Unión'])
    // Una exigencia sí se cuenta sobre lo que queda: dice cuántos cumplen las dos.
    expect(search({ carga: 'camiones' }).facets.comodidades[0]?.title).toBe('Oficina (1)')
  })

  it('sin nada vigente no se presenta como un mercado vacío', () => {
    expect(search({}, 'alquiler', [row({ lastSeen: '2026-12-01' })]).status).toBe('unavailable')
    expect(search({ q: 'nada' }).status).toBe('ok')
  })

  it('pagina, y la página pedida se respeta', () => {
    const many = Array.from({ length: DEPOSITO_PER_PAGE + 3 }, (_, at) =>
      row({ listingId: `infocasas:${100 + at}` })
    )
    const second = search({ pagina: '2' }, 'alquiler', many)
    expect([second.total, second.page, second.items.length]).toEqual([DEPOSITO_PER_PAGE + 3, 2, 3])
  })

  it('corta la descripción que viaja, sin dejar de buscar en la entera', () => {
    const long = row({
      listingId: 'infocasas:9',
      description: `${'palabra '.repeat(120)}montacargas`,
    })
    const { items } = search({ q: 'montacargas' }, 'alquiler', [long])
    expect(items).toHaveLength(1)
    expect(items[0]!.description.length).toBeLessThan(620)
  })

  it('la cobertura trae sólo lo de su operación y ninguna nota interna', () => {
    const { coverage } = search({})
    expect(coverage?.listings).toBe(3)
    expect(coverage?.summary.every(item => item.op === 'alquiler')).toBe(true)
    expect(coverage?.zones.map(zone => zone.place)).toEqual(['Aguada'])
    expect(coverage?.runs).toEqual([{ key: 'infocasas', ok: true, listings: 5 }])
  })
})

describe('la dirección', () => {
  it('va y vuelve, y sólo lleva lo que cambia', () => {
    const query = depositoNormalize({
      tipo: 'galpon,deposito',
      zona: 'Paso de la Arena',
      m2Min: '1.500',
      usdm2Max: '4,5',
      carga: 'camiones,muelle',
      orden: 'grande',
    })
    expect(depositoParams(query)).toEqual({
      tipo: 'galpon,deposito',
      zona: 'Paso de la Arena',
      m2Min: '1500',
      usdm2Max: '4.5',
      carga: 'camiones,muelle',
      orden: 'grande',
    })
    expect(depositoNormalize(depositoParams(query))).toEqual(query)
  })

  it('descarta lo que no existe', () => {
    const query = depositoNormalize({
      tipo: 'nave',
      zona: '<b>',
      orden: 'x',
      dias: '8',
      m2Min: '-3',
    })
    expect(depositoPristine(query)).toBe(true)
    expect(depositoOpOf('otra')).toBe('alquiler')
  })

  it('cada chip saca lo suyo y vuelve a la primera página', () => {
    const query = depositoNormalize({
      m2Min: '100',
      m2Max: '400',
      carga: 'camiones,muelle',
      pagina: '3',
    })
    const chips = depositoChips(query)
    expect(chips.map(chip => chip.label)).toEqual([
      'Entrada para camiones y Muelle o rampa de carga',
      '100 a 400 m²',
    ])
    const left = depositoWithout(query, chips[1]!.keys)
    expect(depositoParams(left)).toEqual({ carga: 'camiones,muelle' })
  })
})

describe('lo que se imprime', () => {
  it('el precio dice por mes, el IVA y el metro', () => {
    expect(depositoPriceLine(row({ plusVat: true })).notes).toEqual([
      'por mes',
      '+ IVA',
      'US$\u00A05 por m²',
    ])
    expect(depositoPriceLine(row({ price: null, usdM2: null }))).toEqual({
      main: 'Precio a consultar',
      notes: [],
    })
    expect(depositoPriceLine(row({ currency: 'UYU', price: 60_000 })).main).toBe('$\u00A060.000')
  })

  it('los datos salen de lo que el aviso afirma, nunca de lo que niega', () => {
    expect(depositoSpecs(row({ heightM: 7.5, office: false, landM2: 1_200 }))).toEqual([
      '7,5 m de altura',
      'Entrada para camiones',
      'Terreno de 1.200 m²',
    ])
    expect(depositoPlace(row({ place: 'Maldonado', department: 'Maldonado' }))).toBe('Maldonado')
  })

  it('una cifra tocada pone su tamaño y queda activa', () => {
    const [tile] = depositoPriceTiles(search({}).coverage, depositoNormalize({}))
    expect(tile).toMatchObject({
      key: '400',
      active: false,
      params: { m2Min: '151', m2Max: '400' },
    })
    expect(
      depositoPriceTiles(search({}).coverage, depositoNormalize(tile!.params))[0]!.active
    ).toBe(true)
  })

  it('las respuestas llevan la fecha y sin muestra no inventan un número', () => {
    const { coverage } = search({})
    expect(depositoPriceAnswer(coverage, 'alquiler')).toContain('26 de diciembre de 2026')
    expect(depositoPriceAnswer(coverage, 'alquiler')).toContain('151 a 400 m², US$\u00A05,3')
    expect(depositoTotalAnswer(coverage, 'alquiler')).toContain('1.100')
    expect(depositoPriceAnswer(null, 'venta')).not.toMatch(/US\$/)
    expect(depositoTotalAnswer(null, 'venta')).not.toMatch(/US\$/)
    expect(depositoEmpty({ pagina: 1 }, 'preparing').facets.zona).toEqual([])
  })

  it('la vista rápida nombra los otros portales y lleva al original', () => {
    const view = depositoQuickView(ROWS[1]!)
    expect(view.externalHref).toBe('https://www.infocasas.com.uy/galpon/1')
    expect(JSON.stringify(view.facts)).toContain('Casasweb')
    expect(depositoListingMark(ROWS[0]!)).toMatchObject({ key: 'infocasas:1' })
  })
})

it('los tamaños de las cifras son los del job', () => {
  const source = readFileSync(resolve(__dirname, '../../../classes/depositos/build.ts'), 'utf8')
  const sizes = [
    ...source.matchAll(/^ {2}\["(\w+)", "[^"]+", ([\d_]+), ([\d_]+|Infinity)\]/gm),
  ].map(([, key, over, upTo]) => [
    key,
    {
      ...(over === '0' ? {} : { m2Min: String(Number(over!.replace('_', '')) + 1) }),
      ...(upTo === 'Infinity' ? {} : { m2Max: upTo!.replace('_', '') }),
    },
  ])
  expect(Object.fromEntries(sizes)).toEqual(DEPOSITO_SIZE_RANGE)
})
