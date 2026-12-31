import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  closedOnSunday,
  expectedCount,
  gapsColor,
  type NicheCell,
  type NicheZone,
  nichesQuery,
  nichesQueryParams,
  type NichesQuery,
  type NichesSnapshot,
  nichesView as viewOf,
  premisesLink,
  monthsText,
  roughDollars,
  roughPesos,
  type ShopOffer,
  sundayOf,
  topGaps,
  verdictLabel,
  verdictLegend,
  zoneFrame,
} from '../../utils/negocioNichos'
import { nicheMoney } from '../../server/utils/negocioCasos'
import { NEGOCIO_RUBROS } from '../../utils/negociosRubros'
import { numberedPins } from '../../utils/zoneMap'

const cell = (rubro: string, zone: string, over: Partial<NicheCell> = {}): NicheCell => ({
  rubro,
  zone,
  count: 4,
  expected: 9.4,
  score: -1.2,
  around: 3000,
  far: 30,
  verdict: 'hueco',
  hours: { known: 4, saturday: 4, sunday: 0, late: 0 },
  rating: 4.5,
  ...over,
})
const zone = (id: string, over: Partial<NicheZone> = {}): NicheZone => ({
  id,
  name: id,
  department: 'Salto',
  kind: 'ciudad',
  barrio: null,
  population: 10_000,
  lat: -31,
  lng: -57,
  commerce: 20,
  premises: { count: 0, names: [] },
  rent: { perM2: 500, sample: 4 },
  sale: { perM2: 1500, sample: 4 },
  income: 100,
  ...over,
})
const spot = (rubro: string, zoneId: string, people: number) => ({
  rubro,
  zone: zoneId,
  lat: 0,
  lng: 0,
  people,
  nearestM: 1500,
  commerce: 9,
  street: null,
})
const prices: NichesSnapshot['prices']['rent'] = {
  curve: [-0.25, 0],
  error: { sample: 900, typical: 31, low: 0.6, high: 1.8 },
}
const offer = (over: Partial<ShopOffer>): ShopOffer => ({
  zone: 'salto',
  op: 'alquiler',
  title: 'Local',
  m2: 40,
  price: 20_000,
  against: 0,
  image: 'https://x.uy/a.jpg',
  key: 'local',
  ...over,
})
const snapshot: NichesSnapshot = {
  key: 'uy',
  generatedAt: '2026-12-30T06:24:00Z',
  usdUyu: 40,
  prices: { rent: prices, sale: prices },
  offers: [
    offer({ m2: 45, against: 10, title: 'Sin foto, más barato', image: null }),
    offer({ m2: 50, against: 20 }),
    offer({ m2: 60, against: -20, title: 'El más conveniente' }),
    offer({ m2: 400 }),
    offer({ zone: 'rivera' }),
    offer({ op: 'venta', price: 90_000, key: undefined, url: 'https://x.uy/1' }),
  ],
  rubros: ['farmacias', 'opticas'].map(rubro => ({
    rubro,
    count: 1,
    perBusiness: 1,
    around: 1,
    sundayShare: null,
    rating: null,
    sweptAt: '2026-12-30',
  })),
  zones: [zone('salto'), zone('pocitos'), zone('rivera')],
  cells: [
    cell('farmacias', 'salto', { blocked: true, score: -3 }),
    cell('farmacias', 'pocitos', { verdict: 'posible', score: -0.7 }),
    cell('farmacias', 'rivera', { score: -1.1 }),
    cell('opticas', 'salto', { score: -1.4 }),
    cell('opticas', 'pocitos', { verdict: 'lleno', score: 2 }),
    cell('opticas', 'rivera', { score: -2 }),
  ],
  spots: [spot('farmacias', 'rivera', 4000), spot('opticas', 'rivera', 7000)],
}
const nichesView = (from: NichesSnapshot, query: NichesQuery) =>
  viewOf(from, query, nicheMoney(from))
const keys = (rows: readonly { rubro: string; zone: string }[]) =>
  rows.map(row => `${row.rubro} ${row.zone}`)

describe('nichesQuery', () => {
  it('lee el rubro y la zona, e ignora lo que no existe', () => {
    expect(nichesQuery({ rubro: 'opticas', zona: 'salto' })).toEqual({
      rubro: 'opticas',
      zona: 'salto',
    })
    expect(nichesQuery({ rubro: 'kioscos', zona: '<b>' })).toEqual({ rubro: '', zona: '' })
    expect(nichesQueryParams({ rubro: '', zona: 'salto' })).toEqual({ zona: 'salto' })
  })
})

describe('nichesView', () => {
  it('sin elegir, muestra los huecos donde se puede abrir, del más claro al menos', () => {
    const view = nichesView(snapshot, { rubro: '', zona: '' })
    expect(keys(view.rows)).toEqual(['opticas rivera', 'opticas salto', 'farmacias rivera'])
    expect(view.spots).toEqual([])
    expect(view.zones.map(one => one.gaps)).toEqual([1, 0, 2])
    expect(keys(topGaps(view.rows))).toEqual(['opticas rivera', 'farmacias rivera'])
  })
  it('con un rubro, todas las zonas, y al final donde la ley no deja', () => {
    const view = nichesView(snapshot, { rubro: 'farmacias', zona: 'salto' })
    expect(keys(view.rows)).toEqual(['farmacias rivera', 'farmacias pocitos', 'farmacias salto'])
    expect(keys(view.spots)).toEqual(['farmacias rivera'])
    expect(verdictLabel(view.rows[2]!)).toBe('La ley no deja')
    expect(verdictLegend(view.rows)).toHaveLength(6)
  })
  it('una zona que no existe es como no elegir ninguna', () => {
    expect(nichesView(snapshot, { rubro: '', zona: 'atlantis' })).toEqual(
      nichesView(snapshot, { rubro: '', zona: '' })
    )
  })
  it('dice qué contesta, para que nadie la lea con otra pregunta', () => {
    expect(nichesView(snapshot, { rubro: 'opticas', zona: 'salto' }).query).toEqual({
      rubro: 'opticas',
      zona: 'salto',
    })
    expect(nichesView(snapshot, { rubro: 'opticas', zona: 'atlantis' }).query.zona).toBe('')
    // Un rubro del directorio que todavía no está en la foto.
    expect(nichesView(snapshot, { rubro: 'gimnasios', zona: '' }).query.rubro).toBe('')
  })
  it('con sólo una zona, todos los rubros de ahí', () => {
    const view = nichesView(snapshot, { rubro: '', zona: 'rivera' })
    expect(keys(view.rows)).toEqual(['opticas rivera', 'farmacias rivera'])
    expect(keys(view.spots)).toEqual(['opticas rivera', 'farmacias rivera'])
    expect(verdictLegend(view.rows)).toHaveLength(5)
  })
})

describe('la plata', () => {
  it('cada fila lleva la suya, y la portada el resumen de cada rubro', () => {
    const view = nichesView(snapshot, { rubro: '', zona: '' })
    expect(view.rows.every(({ money }) => money && money.totalUsd > 0)).toBe(true)
    expect(view.rubroMoney.map(one => one.rubro)).toEqual(['farmacias', 'opticas'])
    // En Salto la ley no deja abrir otra farmacia: no puede ser la mejor zona.
    expect(view.rubroMoney[0]!.best?.zone).not.toBe('salto')
    expect(view.offers).toEqual([])
    expect(view.economia).toBeNull()
  })
  it('con un rubro y una zona da con qué rehacer la cuenta y los locales del tamaño que usa', () => {
    const view = nichesView(snapshot, { rubro: 'opticas', zona: 'salto' })
    expect(view.economia?.rubro).toBe('opticas')
    expect(view.casePrices).toEqual({ usdUyu: 40, prices: snapshot.prices })
    expect(view.offers.map(({ op, title, m2 }) => `${op} ${title} ${m2}`)).toEqual([
      'alquiler El más conveniente 60',
      'alquiler Local 50',
      'alquiler Sin foto, más barato 45',
      'venta Local 40',
    ])
  })
  it('una foto anterior a los precios se lee igual, sin plata', () => {
    const old = { ...snapshot, prices: undefined, offers: undefined } as unknown as NichesSnapshot
    const view = nichesView(old, { rubro: 'opticas', zona: 'salto' })
    expect(view.rows.map(({ money }) => money)).toEqual([null, null, null])
    expect(view.casePrices).toBeNull()
    expect(nichesView(old, { rubro: '', zona: '' }).rubroMoney).toEqual([])
  })
  it('redondea a lo que sabe', () => {
    expect(roughPesos(45_400)).toBe('$\u00A045.000')
    expect(roughPesos(-2_600)).toBe('−$\u00A03.000')
    expect(roughPesos(-300)).toBe('$\u00A00')
    expect(roughDollars(4_644)).toBe('US$\u00A04.600')
    expect(roughDollars(98_243)).toBe('US$\u00A098.000')
    expect([0.2, 23.4, 40, 300].map(monthsText)).toEqual([
      '1 mes',
      '23 meses',
      '3,5 años',
      'Más de 20 años',
    ])
  })
})

describe('lo que se escribe', () => {
  it('cuenta en enteros', () => {
    expect(expectedCount({ expected: 9.4 })).toBe(9)
    expect(expectedCount({ expected: 0.3 })).toBe(0)
  })
  it('habla del domingo sólo si sabe el horario de casi todos', () => {
    expect(sundayOf(cell('opticas', 'salto'))).toBe(0)
    expect(sundayOf(cell('opticas', 'salto', { count: 10 }))).toBeNull()
    expect(sundayOf(cell('opticas', 'salto', { count: 2 }))).toBeNull()
  })
  it('ordena por gente las zonas donde ninguno abre el domingo', () => {
    const view = nichesView(
      { ...snapshot, zones: [zone('salto'), zone('rivera', { population: 90_000 })] },
      { rubro: 'opticas', zona: '' }
    )
    const zones = new Map(view.zones.map(one => [one.id, one]))
    expect(closedOnSunday(view.rows, zones).map(one => one.id)).toEqual(['rivera', 'salto'])
  })
  it('abre los locales en alquiler con el nombre que usan los avisos', () => {
    const offered = (names: string[]) => zone('salto', { premises: { count: 5, names } })
    expect(premisesLink(offered(['Centro', 'Salto']))?.to.query).toEqual({
      department: 'Salto',
      neighborhoods: 'Centro,Salto',
      type: 'local',
    })
    expect(premisesLink(offered(['Centro']))?.to.query.neighborhood).toBe('Centro')
    expect(premisesLink({ ...offered([]), name: 'Nuevo Salto' })).toEqual({
      to: { path: '/alquileres-uruguay', query: { department: 'Salto', type: 'local' } },
      place: 'Salto',
    })
    expect(premisesLink(zone('salto'))).toBeNull()
  })
  it('pinta igual cuatro huecos que nueve', () => {
    expect(gapsColor(4)).toBe(gapsColor(9))
    expect(gapsColor(0)).not.toBe(gapsColor(1))
  })
})

it('cada rubro tiene su dibujo', () => {
  const drawing = (key: string) =>
    new URL(`../../public/img/grabados/negocios/${key}.webp`, import.meta.url)
  expect(NEGOCIO_RUBROS.filter(({ key }) => !existsSync(drawing(key)))).toEqual([])
})

it('los tipos son los del job', () => {
  // Los campos de cada interfaz, sin comentarios ni comillas: el app y el job publican la misma forma.
  const shape = (file: string, name: string) =>
    readFileSync(new URL(file, import.meta.url), 'utf8')
      .match(new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`))![1]!
      .replace(/\/\*\*[\s\S]*?\*\//g, '')
      .match(/\w+\??(?=:)/g)
  const job = '../../../classes/negocios/nichos/types.ts'
  const app = '../../utils/negocioNichos.ts'
  expect(shape(app, 'ShopOffer')).toEqual(shape('../../../classes/locales/offers.ts', 'ShopOffer'))
  for (const name of ['NicheCell', 'NicheZone', 'NicheSpot', 'NicheRubro', 'NichesSnapshot'])
    expect(shape(app, name), name).toEqual(
      name === 'NicheZone'
        ? // `NichePremises` va escrito adentro.
          shape(job, name)!.flatMap(field =>
            field === 'premises' ? [field, ...shape(job, 'NichePremises')!] : field
          )
        : shape(job, name)
    )
})

describe('zoneFrame', () => {
  it('holds the zone and its own spots, not the ones of other zones', () => {
    const near = { ...spot('gimnasios', 'salto', 100), lat: -31.05, lng: -56.9 }
    const other = { ...spot('gimnasios', 'rivera', 100), lat: -30.9, lng: -55.5 }
    const [[south, west], [north, east]] = zoneFrame(zone('salto'), [near, other])
    expect([south, west, north, east].map(value => Number(value.toFixed(3)))).toEqual([
      -31.07, -57.02, -30.98, -56.88,
    ])
  })
})

describe('numberedPins', () => {
  it('two spots at the same place share one mark with both numbers', () => {
    const here = { lat: -34.8, lng: -56.1 }
    expect(numberedPins([here, { lat: -34.9, lng: -56.1 }, { ...here }])).toEqual([
      { ...here, numbers: [1, 3] },
      { lat: -34.9, lng: -56.1, numbers: [2] },
    ])
  })
})
