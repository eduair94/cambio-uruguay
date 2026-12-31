import { describe, expect, it } from 'vitest'
import { economiaOf } from '../../utils/negocioEconomia'
import { NEGOCIO_ECONOMIA_COMIDA } from '../../utils/negocioEconomiaComida'
import {
  type FoodPremise,
  type FoodPremisesSnapshot,
  fitsKind,
  kindSummaries,
  locationEffect,
  premiseDesk,
  premiseFacts,
  premisePin,
  type PremiseRow,
  type PremisesDocument,
  PREMISES_LEGEND,
  PREMISES_PER_PAGE,
  premisesList,
  premisesMap,
  premisesQuery,
  premisesQueryParams,
  premisesQueryWithout,
} from '../../utils/negocioLocales'
import {
  premiseListingMark,
  premisePath,
  premiseQuickView,
} from '../../utils/negocioLocalesQuickView'
import type { NicheCell, NichesSnapshot, NicheZone } from '../../utils/negocioNichos'
import { salesShare } from '../../utils/negocioRentabilidad'
import { FOOD_RUBROS } from '../../utils/negociosRubros'

const SALE_URL = 'https://www.infocasas.com.uy/local/1'
const RUBROS = NEGOCIO_ECONOMIA_COMIDA.map(({ rubro }) => rubro)
const zoneOf = (id: string, name: string, department: string) =>
  ({
    id,
    name,
    department,
    income: 100,
    rent: { perM2: 700, sample: 20 },
    sale: { perM2: 1800, sample: 20 },
  }) as NicheZone
const prices = {
  curve: [-0.25, 0] as [number, number],
  error: { sample: 900, typical: 31, low: 0.6, high: 1.8 },
}
const zones = [
  zoneOf('centro', 'Centro', 'Montevideo'),
  zoneOf('salto', 'Salto', 'Salto'),
  zoneOf('la-paloma', 'La Paloma', 'Rocha'),
]
const niches = {
  generatedAt: '2026-12-31T00:00:00.000Z',
  usdUyu: 40,
  prices: { rent: prices, sale: prices },
  zones,
  cells: zones.flatMap(({ id }) =>
    RUBROS.map(rubro => ({ rubro, zone: id, count: 10, expected: 10 }) as NicheCell)
  ),
} as unknown as NichesSnapshot
const premise = (over: Partial<FoodPremise> = {}): FoodPremise => ({
  id: 'a1',
  zone: 'centro',
  op: 'alquiler',
  title: 'Local en 18 de Julio',
  m2: 90,
  price: 45_000,
  against: 0,
  image: null,
  key: 'x',
  lat: -34.9,
  lng: -56.18,
  around: { people: 34_210, boardings: 12_345, offices: 8, shops: 20 },
  food: 12,
  rivals: RUBROS.map((_, i) => i),
  demand: RUBROS.map(() => 0),
  kitchen: null,
  ...over,
})
const snapshot: FoodPremisesSnapshot = {
  generatedAt: '2026-12-31T00:00:00.000Z',
  rubros: RUBROS,
  spread: 1.2,
  check: { metro: { places: 9, ratio: 40, r2: 0.3 }, interior: { places: 9, ratio: 9, r2: 0.1 } },
  excluded: { forbidden: 3, indoors: 2 },
  premises: [],
}
const desk = premiseDesk(snapshot, niches, economiaOf)
const row = (over: Partial<FoodPremise> = {}): PremiseRow => desk.rowOf(premise(over))!
const chanceOf = (one: PremiseRow, rubro = 'restaurantes') =>
  one.options.find(option => option.rubro === rubro)!.chance

describe('los tipos de comida', () => {
  it('son los que tienen ficha', () => {
    expect([...FOOD_RUBROS].sort()).toEqual([...RUBROS].sort())
  })
})

describe('las cuentas de un local', () => {
  it('prueba sólo los tipos que entran en esos metros, de lo que mejor cierra a lo que peor', () => {
    const { options } = row()
    expect(options.map(({ rubro }) => rubro).sort()).toEqual(
      RUBROS.filter(rubro => fitsKind(90, economiaOf(rubro)!)).sort()
    )
    expect(options.map(({ chance }) => chance)).toEqual(
      options.map(({ chance }) => chance).sort((a, b) => b - a)
    )
    expect(desk.rowOf(premise({ m2: 5_000 }))).toBeNull()
  })
  it('usa el alquiler del aviso', () => {
    expect(chanceOf(row({ price: 90_000 }))).toBeLessThan(chanceOf(row()))
    expect(desk.caseOf(premise(), 'restaurantes')!.setup.rentUyu).toBe(45_000)
  })
  it('una cuadra mejor vende más, y con tope', () => {
    const at = (demand: number) => chanceOf(row({ demand: RUBROS.map(() => demand) }))
    expect(at(1)).toBeGreaterThan(at(0))
    expect(at(-1)).toBeLessThan(at(0))
    expect(at(50)).toBeLessThan(100)
    expect(locationEffect(0, 1.2, economiaOf('restaurantes')!)).toBe(1)
  })
  it('en un balneario la buena cuadra no suma, y la mala resta', () => {
    const at = (demand: number) =>
      chanceOf(row({ zone: 'la-paloma', demand: RUBROS.map(() => demand) }))
    expect(at(2)).toBe(at(0))
    expect(at(-2)).toBeLessThan(at(0))
  })
  it('una cocina hecha pide menos plata', () => {
    const total = (one: PremiseRow) => one.options.find(o => o.rubro === 'restaurantes')!.totalUsd
    expect(total(row({ kitchen: 'hecha' }))).toBeLessThan(total(row()))
    expect(total(row({ kitchen: 'apta' }))).toBe(total(row()))
  })
  it('comprar suma el precio pedido y saca el alquiler', () => {
    const rented = row().options.find(({ rubro }) => rubro === 'restaurantes')!
    const bought = row({ op: 'venta', price: 150_000 }).options.find(
      ({ rubro }) => rubro === 'restaurantes'
    )!
    expect(bought.totalUsd).toBeGreaterThan(rented.totalUsd + 100_000)
    expect(bought.takesUyu).toBeGreaterThan(rented.takesUyu)
    // Lo mismo que muestran las cuentas al abrirlo.
    const { buy } = desk.caseOf(premise({ op: 'venta', price: 150_000 }), 'restaurantes')!
    expect(bought).toMatchObject({
      takesUyu: Math.round(buy!.month.takesUyu),
      totalUsd: Math.round(buy!.totalUsd),
      paybackMonths: Math.round(buy!.paybackMonths!),
    })
  })
})

describe('salesShare', () => {
  const economia = economiaOf('restaurantes')!
  it('no cambia lo típico y nunca suma sin fin', () => {
    expect(salesShare(economia, 1, 1)).toBeCloseTo(1)
    const twice = salesShare(economia, 2)
    const much = salesShare(economia, 3, 3, 3)
    expect(twice).toBeGreaterThan(1)
    expect(much).toBeGreaterThan(twice)
    expect(economia.sales.mid * much).toBeLessThan(economia.sales.high)
  })
})

const rows = [
  row(),
  row({ id: 'a2', price: 60_000, title: 'Esquina en Centro' }),
  row({ id: 'a3', zone: 'salto', price: 30_000, kitchen: 'hecha', title: 'Ex pizzería' }),
  row({ id: 'v1', op: 'venta', price: 120_000, title: 'Local en venta' }),
]
const document: PremisesDocument = {
  generatedAt: snapshot.generatedAt,
  rows,
  kinds: kindSummaries(rows),
  check: snapshot.check,
  excluded: snapshot.excluded,
}
const list = (raw: Record<string, string>) => premisesList(document, premisesQuery(raw))
const idsOf = (raw: Record<string, string>) =>
  list(raw)
    .items.map(({ id }) => id)
    .sort()

describe('la búsqueda', () => {
  it('va y vuelve por la dirección, sin lo que no existe', () => {
    const raw = {
      q: 'centro',
      tipo: 'pizzerias,bares',
      para: 'alquiler',
      poner: '50',
      orden: 'deja',
      vista: 'mapa',
      pagina: '2',
    }
    const query = premisesQuery(raw)
    expect(premisesQuery(premisesQueryParams(query))).toEqual(query)
    expect(
      premisesQueryParams(premisesQuery({ tipo: 'x', para: 'canje', orden: 'nada', pagina: '-3' }))
    ).toEqual({})
    expect(premisesQueryWithout(query, ['q', 'tipo'])).toMatchObject({ q: '', tipo: '', pagina: 1 })
  })
  it('filtra por texto, zona, operación y cocina', () => {
    expect(idsOf({ q: 'esquina' })).toEqual(['a2'])
    expect(idsOf({ zona: 'salto' })).toEqual(['a3'])
    expect(idsOf({ para: 'venta' })).toEqual(['v1'])
    expect(idsOf({ cocina: 'hecha' })).toEqual(['a3'])
  })
  it('con un tipo elegido cada local muestra ése, y los demás tipos se siguen contando', () => {
    const found = list({ tipo: 'bares' })
    expect(new Set(found.items.flatMap(({ options }) => options.map(o => o.rubro)))).toEqual(
      new Set(['bares'])
    )
    expect(found.facets.tipo.length).toBeGreaterThan(1)
  })
  it('la plata que uno tiene mira todo lo que se puede abrir, sin importar el orden', () => {
    const steps = list({}).facets.poner.map(({ value }) => value)
    expect(steps.length).toBeGreaterThan(1)
    for (const poner of steps) {
      const counts = ['mejor', 'deja', 'poner', 'recupera'].map(
        orden => list({ poner, orden }).matched
      )
      expect(new Set(counts).size).toBe(1)
      expect(counts[0]).toBe(list({}).facets.poner.find(({ value }) => value === poner)!.count)
    }
    const { items } = list({ poner: '50' })
    for (const { options } of items)
      for (const { totalUsd } of options) {
        expect(totalUsd).toBeGreaterThan(25_000)
        expect(totalUsd).toBeLessThanOrEqual(50_000)
      }
  })
  it('ordena por lo que se pide', () => {
    const best = (orden: string) => list({ orden }).items.map(({ options }) => options[0]!)
    const takes = best('deja').map(({ takesUyu }) => takesUyu)
    expect(takes).toEqual([...takes].sort((a, b) => b - a))
    const totals = best('poner').map(({ totalUsd }) => totalUsd)
    expect(totals).toEqual([...totals].sort((a, b) => a - b))
  })
  it('manda tres tipos por tarjeta y nada de lo que usa la cuenta', () => {
    const { items, perPage, total } = list({})
    expect(perPage).toBe(PREMISES_PER_PAGE)
    expect(total).toEqual({ rent: 3, sale: 1 })
    for (const item of items) {
      expect(item.options.length).toBeLessThanOrEqual(3)
      expect(item).not.toHaveProperty('demand')
      expect(item).not.toHaveProperty('rivals')
    }
    expect(premisesMap(document, premisesQuery({})).total).toBe(4)
  })
  it('sin la foto del job la forma es la misma', () => {
    expect(premisesList(null, premisesQuery({}))).toMatchObject({
      items: [],
      matched: 0,
      kinds: [],
      unavailable: true,
    })
  })
})

describe('los tipos comparados', () => {
  it('cuenta sólo los de alquiler, y nombra una zona con tres locales o más', () => {
    const [first] = kindSummaries(rows)
    expect(first!.premises).toBe(3)
    expect(first!.zones).toEqual([])
    const more = kindSummaries([...rows, row({ id: 'a4', price: 50_000 })])
    expect(more[0]!.zones.map(({ id }) => id)).toEqual(['centro'])
  })
})

describe('en pantalla', () => {
  const textOf = (over: Partial<FoodPremise>) =>
    premiseFacts(premise(over))
      .map(({ text }) => text)
      .join(' | ')
  it('dice lo que hay alrededor y lo que dice el aviso', () => {
    const text = textOf({ kitchen: 'hecha', keyMoney: true, food: 1 })
    expect(text).toContain('34.000 vecinos')
    expect(text).toContain('1 local de comida')
    expect(text).toContain('llave')
    expect(
      textOf({ around: { people: 900, boardings: null, offices: 0, shops: 0 } })
    ).not.toContain('ómnibus')
    expect(textOf({ zone: 'la-paloma' })).toContain('verano')
  })
  it('la vista rápida lleva a la ficha del alquiler o al aviso de la venta', () => {
    const [cheap, sale] = premisesMap(
      {
        ...document,
        rows: [
          row({ against: -25, keyMoney: true }),
          row({
            id: 'v2',
            op: 'venta',
            price: 120_000,
            key: undefined,
            url: SALE_URL,
            against: 30,
          }),
        ],
      },
      premisesQuery({})
    ).items.sort((a, b) => a.id.localeCompare(b.id))
    const rented = premiseQuickView(cheap!, { photos: [], detailTo: premisePath(cheap!) })
    expect(rented).toMatchObject({ detailTo: '/alquileres/x', externalHref: null })
    expect(rented.compare).toContain('25 % menos')
    expect(rented.notices!.map(({ text }) => text).join()).toContain('llave')
    const bought = premiseQuickView(sale!, { photos: [], detailTo: premisePath(sale!) })
    expect(bought).toMatchObject({ detailTo: null, externalHref: SALE_URL, compare: null })
    expect(bought.externalLabel).toBe('Ver en InfoCasas')
    // Las chances son las de quien paga alquiler: en una compra se dice.
    const labels = ({ facts }: typeof bought) => facts!.map(({ label }) => label)
    expect(labels(bought)).toContain('Cubrirían los costos, alquilando')
    expect(labels(rented)).toContain('Cubrirían los costos')
    // Con filtros, el primero no es siempre el que mejor cierra en ese local.
    expect(labels(rented)[0]).toBe('Qué abrir')
    expect(bought.notices!.map(({ text }) => text).join()).toContain('30 % más')
    expect(premiseListingMark(cheap!).href).toMatch(/^https:.*\/alquileres\/x$/)
    expect(premiseListingMark(sale!).href).toBe(SALE_URL)
  })
  it('todo local tiene un color de la leyenda', () => {
    for (const item of premisesMap(document, premisesQuery({})).items)
      expect(PREMISES_LEGEND.map(({ label }) => label)).toContain(premisePin(item).iconLabel)
  })
})
