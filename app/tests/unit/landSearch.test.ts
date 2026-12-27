import { describe, expect, it, vi } from 'vitest'
import {
  landEmptyQuery,
  landNormalizeQuery,
  type LandCard,
  type LandFacetKey,
} from '../../utils/land'
import { landMap, landPageOf, landSearch } from '../../utils/landSearch'
import {
  LAND_NOW,
  LAND_ZONES,
  landCardOf,
  landComparison,
  landIndexOf,
  landZoneOf,
} from './helpers/landRows'

// An agency's evidence is only good for a month (utils/propertyAdvertiser.ts).
vi.setSystemTime(LAND_NOW)

const search = (rows: LandCard[], input: Record<string, unknown> = {}, words?: Set<string>) =>
  landSearch(landIndexOf(rows), landNormalizeQuery(input), { now: LAND_NOW, words: words ?? null })
const found = (rows: LandCard[], input?: Record<string, unknown>, words?: Set<string>) =>
  search(rows, input, words).rows.map(({ key }) => key.split('-')[1])

/** Adverts that differ in everything a filter looks at. */
const deal = (level: 'solid' | 'exploratory', ...reasons: Array<'price' | 'rent' | 'growth'>) => ({
  level,
  reasons,
})
const agency = (id: number, name: string) => ({
  version: 1 as const,
  key: `infocasas:${id}`,
  name,
  profileUrl: `https://www.infocasas.com.uy/inmobiliarias/perfil/${id}-x`,
  listingsUrl: `https://www.infocasas.com.uy/inmobiliarias/${id}-x/propiedades`,
  observedAt: '2026-12-26T11:00:00.000Z',
})
const soil = { category: null, instrument: '', flood: null, readAt: '2026-12-20' }
const MIXED = [
  landCardOf({
    key: 'infocasas-1',
    opportunity: deal('solid', 'price'),
    compare: landComparison(),
    agency: agency(10, 'Uno'),
    facts: { water: true, power: true, sea: 'front', category: 'urbano' },
    soil: { ...soil, category: 'rural' },
  }),
  landCardOf({
    key: 'infocasas-2',
    opportunity: deal('exploratory', 'rent', 'growth'),
    agency: agency(20, 'Dos'),
    facts: { water: true, sea: '500', frontM: 12 },
    price: { usd: 20_000, amount: 20_000, currency: 'USD', basis: 'total', from: false },
    zone: 'maldonado/punta-del-este',
    zones: ['maldonado/punta-del-este'],
    place: 'Punta del Este',
    within: '',
  }),
  landCardOf({
    key: 'infocasas-3',
    opportunity: deal('solid', 'price'),
    repeated: true,
    compare: landComparison(),
    agency: agency(10, 'Uno'),
    building: true,
  }),
  landCardOf({
    key: 'casasweb-4',
    source: 'casasweb',
    kind: 'campo',
    department: 'Rocha',
    place: '',
    within: '',
    zone: null,
    zones: [],
    area: null,
    usdM2: null,
    sellerType: 'particular',
    sellerName: '',
    freshAt: '2026-12-25',
    facts: { water: false, category: 'rural' },
  }),
  landCardOf({
    key: 'casasweb-5',
    source: 'casasweb',
    kind: 'chacra',
    department: 'Rocha',
    place: 'Centro',
    within: '',
    zone: 'rocha/centro',
    zones: ['rocha/centro'],
    cut: { fromUsd: 70_000, day: '2026-12-20', pct: 14 },
    image: 'https://fotos.example/5.jpg',
    soil,
  }),
]

describe('the filters of a land search', () => {
  it('shows everything on offer when nothing was asked, in the order of the job', () => {
    expect(found(MIXED)).toEqual(['1', '2', '3', '4', '5'])
    expect(landSearch(landIndexOf([]), landEmptyQuery(), { now: LAND_NOW }).rows).toEqual([])
  })

  it('looks inside a place and everything it contains', () => {
    expect(found(MIXED, { zona: 'maldonado/punta-del-este' })).toEqual(['1', '2', '3'])
    expect(found(MIXED, { zona: 'maldonado/la-barra' })).toEqual(['1', '3'])
    expect(found(MIXED, { zona: 'maldonado/no-existe' })).toEqual([])
  })

  it('offers the same land once among the opportunities', () => {
    expect(found(MIXED, { oportunidades: '1' })).toEqual(['1', '2'])
    expect(found(MIXED, { motivo: 'precio' })).toEqual(['1'])
    expect(found(MIXED, { motivo: 'crece,precio' })).toEqual(['1', '2'])
    expect(found(MIXED, { firmes: '1' })).toEqual(['1'])
    expect(found(MIXED, { firmes: '1', motivo: 'alquilar' })).toEqual([])
  })

  it('asks for every feature and for any of the other options', () => {
    expect(found(MIXED, { tiene: 'agua' })).toEqual(['1', '2'])
    expect(found(MIXED, { tiene: 'agua,luz' })).toEqual(['1'])
    expect(found(MIXED, { tipo: 'campo,chacra' })).toEqual(['4', '5'])
    expect(found(MIXED, { mar: 'frente' })).toEqual(['1'])
    expect(found(MIXED, { mar: '1000' })).toEqual(['1', '2'])
  })

  it('believes the official map before the advert', () => {
    expect(found(MIXED, { suelo: 'urbano' })).toEqual([])
    expect(found(MIXED, { suelo: 'rural' })).toEqual(['1', '4'])
  })

  it('leaves out of a range what does not say its figure', () => {
    expect(found(MIXED, { supmin: '1' })).toEqual(['1', '2', '3', '5'])
    expect(found(MIXED, { m2max: '1000000' })).toEqual(['1', '2', '3', '5'])
    expect(found(MIXED, { preciomin: '20000', preciomax: '20000' })).toEqual(['2'])
    expect(found(MIXED, { frente: '12' })).toEqual(['2'])
    expect(found(MIXED, { frente: '12.1' })).toEqual([])
  })

  it('finds the rest of what the panel offers', () => {
    expect(found(MIXED, { bajo: '1' })).toEqual(['5'])
    expect(found(MIXED, { fotos: '1' })).toEqual(['5'])
    expect(found(MIXED, { libre: '1' })).toEqual(['1', '2', '4', '5'])
    expect(found(MIXED, { fuente: 'casasweb', vende: 'particular' })).toEqual(['4'])
    expect(found(MIXED, { inmobiliaria: 'infocasas:20,infocasas:99' })).toEqual(['2'])
    expect(found(MIXED, { claves: 'casasweb-5,infocasas-1' })).toEqual(['1', '5'])
    expect(found(MIXED, { q: 'algo' }, new Set(['infocasas-2', 'infocasas-99']))).toEqual(['2'])
    expect(found(MIXED, { q: 'algo' }, new Set())).toEqual([])
  })

  it('dates an advert by its day, whether it carries the hour or not', () => {
    const on = (key: string, freshAt: string) => landCardOf({ key: `infocasas-${key}`, freshAt })
    const rows = [
      on('1', '2026-12-25'),
      on('2', '2026-12-25T08:00:00.000Z'),
      on('3', '2026-12-24T23:59:00.000Z'),
    ]
    expect(found(rows, { dias: '1' })).toEqual(['1', '2'])
    expect(found(rows, { dias: '3' })).toHaveLength(3)
  })

  it('takes «asks less» only from a comparison the card shows', () => {
    const rows = [
      landCardOf({ key: 'infocasas-1', compare: landComparison({ gapPct: 20 }) }),
      landCardOf({ key: 'infocasas-2', compare: landComparison({ gapPct: 19.9 }) }),
      landCardOf({ key: 'infocasas-3', compare: landComparison({ gapPct: 40, spread: 0.81 }) }),
      landCardOf({ key: 'infocasas-4', compare: landComparison({ gapPct: -30 }) }),
      landCardOf({ key: 'infocasas-5' }),
    ]
    expect(found(rows, { debajo: '20' })).toEqual(['1'])
  })

  it('does not call dry a land whose point nobody looked at', () => {
    const rows = [
      landCardOf({ key: 'infocasas-1', soil }),
      landCardOf({ key: 'infocasas-2', soil: { ...soil, flood: 'baja' } }),
      landCardOf({ key: 'infocasas-3', soil, conditions: ['floodable'] }),
      landCardOf({ key: 'infocasas-4' }),
    ]
    expect(found(rows, { seco: '1' })).toEqual(['1'])
  })

  it('stops offering what nobody saw in ten days, or has no readable date', () => {
    const seen = (key: string, lastSeen: string) =>
      landCardOf({ key: `infocasas-${key}`, lastSeen })
    const rows = [
      seen('1', '2026-12-16T12:00:00.000Z'),
      seen('2', '2026-12-16T11:59:59.000Z'),
      seen('3', 'ayer'),
    ]
    const { rows: left, facets } = search(rows)
    expect(left.map(({ key }) => key)).toEqual(['infocasas-1'])
    expect(facets.departamento).toEqual([{ value: 'Maldonado', label: 'Maldonado', count: 1 }])
  })
})

describe('the order of a land search', () => {
  const row = (key: string, usd: number, m2: number | null, freshAt: string) =>
    landCardOf({
      key: `infocasas-${key}`,
      price: { usd, amount: usd, currency: 'USD', basis: 'total', from: false },
      area: m2 === null ? null : { m2, check: 'declared' },
      usdM2: m2 === null ? null : usd / m2,
      freshAt,
    })
  const rows = [
    row('1', 50, null, '2026-12-01'),
    row('2', 90, 10, '2026-12-03'),
    row('3', 10, 5, '2026-12-02T10:00:00.000Z'),
    row('4', 50, 10, ''),
    row('5', 50, null, '2026-12-03'),
  ]
  it.each([
    ['precio', '31452'],
    ['precio-desc', '21453'],
    ['m2', '34215'],
    ['superficie', '32415'],
    ['superficie-desc', '24315'],
    ['recientes', '25314'],
    ['oportunidad', '12345'],
  ])('%s, with what has no figure at the end and equal ones as they came', (orden, expected) => {
    expect(found(rows, { orden }).join('')).toBe(expected)
  })

  it('cuts the pages without repeating or skipping one, and past the end there is nothing', () => {
    const many = Array.from({ length: 50 }, (_, index) => landCardOf({ key: `infocasas-${index}` }))
    const pages = [1, 2, 3, 4].map(page => landPageOf(search(many, { orden: 'precio' }).rows, page))
    expect(pages.map(({ length }) => length)).toEqual([24, 24, 2, 0])
    expect(new Set(pages.flat().map(({ key }) => key)).size).toBe(50)
  })
})

describe('the figure beside each option', () => {
  /** What each facet promises: this many adverts if you pick it, with the rest of the search as it is. */
  const click: Record<LandFacetKey, (value: string) => Record<string, unknown>> = {
    // A department counts whole: its places are the next menu.
    departamento: value => ({ departamento: value, zona: '' }),
    zona: value => ({ zona: value, departamento: '' }),
    tipo: value => ({ tipo: value }),
    tiene: value => ({ tiene: value }),
    suelo: value => ({ suelo: value }),
    vende: value => ({ vende: value }),
    inmobiliaria: value => ({ inmobiliaria: value }),
    oportunidades: value =>
      value === 'solid'
        ? { firmes: '1', motivo: '' }
        : { oportunidades: '1', motivo: '', firmes: '' },
    motivo: value => ({ motivo: value }),
    fuente: value => ({ fuente: value }),
  }
  it.each([
    {},
    { tipo: 'terreno' },
    { departamento: 'Maldonado', zona: 'maldonado/la-barra' },
    { departamento: 'Rocha' },
    { oportunidades: '1' },
    { firmes: '1', motivo: 'precio' },
    { tiene: 'agua' },
    { fuente: 'casasweb', suelo: 'rural' },
    { inmobiliaria: 'infocasas:10' },
    { preciomax: '30000', vende: 'inmobiliaria' },
  ])('is what a click on it leaves: %j', input => {
    const { facets } = search(MIXED, input)
    for (const key of Object.keys(click) as LandFacetKey[])
      for (const { value, count } of facets[key]) {
        const tiene = key === 'tiene' ? [input.tiene, value].filter(Boolean).join(',') : undefined
        const next = { ...input, ...click[key](value), ...(tiene && { tiene }) }
        const { rows } = search(MIXED, next)
        const left =
          key === 'oportunidades'
            ? rows.filter(({ opportunity }) => opportunity?.level === value)
            : rows
        expect(count, `${key}=${value}`).toBe(left.length)
      }
  })

  it('names a place with its department only when another has the same name', () => {
    const zones = [
      ...LAND_ZONES,
      landZoneOf('rocha/centro', { place: 'Centro', department: 'Rocha' }),
      landZoneOf('salto/centro', { place: 'Centro', department: 'Salto' }),
    ]
    const { facets } = landSearch(landIndexOf(MIXED, zones), landEmptyQuery(), { now: LAND_NOW })
    expect(facets.zona).toEqual([
      { value: 'maldonado/punta-del-este', label: 'Punta del Este', count: 3 },
      { value: 'maldonado/la-barra', label: 'La Barra', count: 2 },
      { value: 'rocha/centro', label: 'Centro, Rocha', count: 1 },
    ])
  })

  it('still names an agency that was searched for, past the longest list and with nothing left', () => {
    const rows = Array.from({ length: 180 }, (_, index) => {
      const id = index < 90 ? index : index - 90
      return landCardOf({
        key: `infocasas-${index}`,
        // The last one has a single advert: outside the eighty largest.
        agency: agency(index === 179 ? 500 : id + 1, index === 179 ? 'Última' : `A${id}`),
      })
    })
    const listed = (input: Record<string, unknown>) => search(rows, input).facets.inmobiliaria
    expect(listed({})).toHaveLength(80)
    expect(listed({}).some(({ value }) => value === 'infocasas:500')).toBe(false)
    expect(listed({ inmobiliaria: 'infocasas:500' })).toContainEqual({
      value: 'infocasas:500',
      label: 'Última',
      count: 1,
    })
    expect(listed({ inmobiliaria: 'infocasas:500', tipo: 'campo' })).toEqual([
      { value: 'infocasas:500', label: 'Última', count: 0 },
    ])
    // Nobody knows its name: there is nothing to list.
    expect(listed({ inmobiliaria: 'infocasas:99999', tipo: 'campo' })).toEqual([])
  })

  it('finds the same adverts without counting', () => {
    for (const input of [{}, { oportunidades: '1' }, { tipo: 'campo', departamento: 'Rocha' }]) {
      const query = landNormalizeQuery(input)
      const options = { now: LAND_NOW }
      const bare = landSearch(landIndexOf(MIXED), query, { ...options, count: false })
      expect(bare.rows).toEqual(landSearch(landIndexOf(MIXED), query, options).rows)
      expect(Object.values(bare.facets).flat()).toEqual([])
    }
  })
})

describe('the map of a land search', () => {
  const at = (precision: 'approximate' | 'shared') => ({ lat: -34.91, lng: -54.87, precision })
  const rows = [
    landCardOf({ key: 'infocasas-1', geo: at('approximate'), opportunity: deal('solid', 'price') }),
    // The point of the whole development marks its place, not the land.
    landCardOf({ key: 'infocasas-2', geo: at('shared'), opportunity: deal('solid', 'price') }),
    landCardOf({ key: 'infocasas-3', opportunity: deal('solid', 'price'), repeated: true }),
    landCardOf({ key: 'infocasas-4', zones: ['maldonado/perdida', 'maldonado/punta-del-este'] }),
    landCardOf({ key: 'infocasas-5', zone: null, zones: [] }),
    landCardOf({ key: 'infocasas-6', zones: ['maldonado/perdida'] }),
    landCardOf({ key: 'infocasas-7', geo: at('approximate'), place: '', repeated: true }),
  ]
  const zones = [...LAND_ZONES, landZoneOf('maldonado/perdida', { lat: null, lng: null })]
  const map = landMap(landIndexOf(rows, zones), rows)

  it('puts every advert somewhere, or says it could not', () => {
    expect(map.points.map(({ key }) => key)).toEqual(['infocasas-1', 'infocasas-7'])
    expect(map.zones.map(({ key, count }) => [key, count])).toEqual([
      ['maldonado/la-barra', 2],
      ['maldonado/punta-del-este', 1],
    ])
    expect(map.unplaced).toBe(2)
    const inPlaces = map.zones.reduce((sum, { count }) => sum + count, 0)
    expect(map.points.length + inPlaces + map.unplaced).toBe(map.total)
    expect(map.total).toBe(rows.length)
  })

  it('marks the same land as an opportunity once', () => {
    expect(map.zones[0]!.opportunities).toBe(1)
    expect(map.points.map(({ level }) => level)).toEqual(['solid', null])
    expect(map.points[1]!.place).toBe('Maldonado')
  })
})
