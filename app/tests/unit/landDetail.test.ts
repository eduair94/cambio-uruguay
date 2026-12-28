import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  LAND_DETAIL_DESCRIPTION_MAX,
  LAND_DETAIL_TITLE_MAX,
  landCompareScale,
  landComparison,
  landDetailFacts,
  landDetailTitle,
  landGoneZone,
  landIsSearch,
  landListingNode,
  landMapTarget,
  landNoComparison,
  landPriceSeries,
  landSeoDescription,
  landSeoTitle,
  landSpot,
} from '../../utils/landDetail'
import {
  landCardOf,
  landComparison as compared,
  landListingOf,
  landZoneOf,
} from './helpers/landRows'

const readApp = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

describe('the title of the advert', () => {
  const title = (text: string, over = {}) => landDetailTitle(landCardOf({ title: text, ...over }))

  it('calms a shouted title and gives the places their accents back', () => {
    expect(title('¡¡¡OPORTUNIDAD!!! TERRENO EN LA BARRA 600 M2 🔥🔥')).toBe(
      'Oportunidad terreno en La Barra 600 m²'
    )
    expect(
      title('TERRENO EN PINARES, PUNTA DEL ESTE USD 60.000', {
        place: 'Pinares',
        within: 'Punta del Este',
      })
    ).toBe('Terreno en Pinares, Punta del Este USD 60.000')
    expect(title('CHACRA EN SAN JOSE CON OSE Y UTE', { place: '', department: 'San José' })).toBe(
      'Chacra en San José con OSE y UTE'
    )
  })
  it('leaves a title in plain writing as its seller wrote it', () => {
    expect(title('Lote en Barrio Lausana, a 200 m del mar')).toBe(
      'Lote en Barrio Lausana, a 200 m del mar'
    )
  })
  it('names a place only as a whole word', () => {
    expect(title('TERRENO CERCA DE LA BARRANCA', { place: 'La Barra' })).toBe(
      'Terreno cerca de la barranca'
    )
  })
  it('falls back to what it is when nothing is left', () => {
    expect(title('!!! 🔥 ---')).toBe('Terreno')
  })
})

describe('the head of the page', () => {
  const long = {
    place: 'Balneario Buenos Aires y Santa Mónica',
    within: 'Punta del Este',
    price: {
      usd: 1_234_567,
      amount: 49_382_680,
      currency: 'UYU' as const,
      basis: 'total' as const,
      from: true,
    },
    area: { m2: 1_234_567, check: 'confirmed' as const },
    compare: compared(),
  }
  it('says what is offered and where, never what the seller shouts', () => {
    const card = landCardOf({ title: '¡¡LIQUIDO YA!!' })
    expect(landSeoTitle(card)).toBe('Terreno de 600 m² en La Barra')
    expect(landSeoDescription(card)).toMatch(/^Terreno de 600 m² en La Barra, .*US\$ 60\.000/)
  })
  it.each([landCardOf(), landCardOf(long), landCardOf({ ...long, kind: 'chacra' })])(
    'fits what a search engine shows',
    card => {
      expect(landSeoTitle(card).length).toBeLessThanOrEqual(LAND_DETAIL_TITLE_MAX)
      expect(landSeoDescription(card).length).toBeLessThanOrEqual(LAND_DETAIL_DESCRIPTION_MAX)
    }
  )
  it('does not state a surface the advert contradicts', () => {
    const card = landCardOf({ area: { m2: 600, check: 'conflict' } })
    expect(landSeoTitle(card)).not.toContain('600')
    expect(landSeoDescription(card)).not.toContain('600 m²')
  })
  it('gives as an offer only a price that is of the whole land', () => {
    const node = (over = {}) => landListingNode(landListingOf(over), 'https://x.uy/a', [])
    expect(node().offers).toMatchObject({ price: 60_000, priceCurrency: 'USD' })
    expect(node({ price: { ...landCardOf().price, from: true } })).not.toHaveProperty('offers')
    expect(node({ price: { ...landCardOf().price, basis: 'per_hectare' } })).not.toHaveProperty(
      'offers'
    )
  })
})

describe('the facts', () => {
  const value = (facts: Parameters<typeof landCardOf>[0], label: string) =>
    landDetailFacts(landCardOf(facts)).find(fact => fact.label === label)?.value

  it('always answers for the services, and silence is not a no', () => {
    const facts = landDetailFacts(landCardOf({ facts: { water: true, power: false } }))
    expect(facts.filter(({ value: said }) => said === 'Sin dato')).toHaveLength(1)
    expect(facts.filter(({ value: said }) => said === 'Dice que no tiene')).toHaveLength(1)
    expect(facts.filter(({ value: said }) => said === 'Sí')).toHaveLength(1)
  })
  it('leaves out what the advert does not say, except the surface', () => {
    expect(value({ area: null }, 'Superficie')).toBe('Sin dato')
    expect(value({}, 'Frente')).toBeUndefined()
    expect(value({ facts: { frontM: 12.5 } }, 'Frente')).toBe('12,5 m')
  })
  it('keeps a zero the advert does say', () => {
    expect(value({ facts: { fos: 0 } }, 'Ocupación del suelo (FOS)')).toBe('0 %')
  })
})

describe('the comparison', () => {
  it('draws this land and the half in the middle inside the scale', () => {
    const scale = landCompareScale(landCardOf({ compare: compared() }))!
    expect(scale).toMatchObject({ band: [120, 180], median: 147, value: 100 })
    expect(scale.min).toBeLessThan(100)
    expect(scale.max).toBeGreaterThan(180)
  })
  it('speaks of a chacra by the hectare', () => {
    const chacra = landCardOf({
      kind: 'chacra',
      usdM2: 1,
      compare: compared({ p25: 1.2, median: 1.5, p75: 2 }),
    })
    expect(landCompareScale(chacra)).toMatchObject({ value: 10_000, median: 15_000 })
  })
  it('says nothing from adverts that disagree too much, or without a surface', () => {
    for (const over of [{ compare: compared({ spread: 0.9 }) }, { compare: null }]) {
      expect(landComparison(landCardOf(over))).toBeNull()
      expect(landCompareScale(landCardOf(over))).toBeNull()
    }
    expect(landComparison(landCardOf({ compare: compared(), usdM2: null }))).toBeNull()
  })
  it('gives a different reason for each absence', () => {
    const reasons = [
      landCardOf({ kind: 'campo' }),
      landCardOf({ price: { ...landCardOf().price, from: true } }),
      landCardOf({ area: { m2: 600, check: 'conflict' } }),
      landCardOf({ area: null }),
      landCardOf({ compare: compared({ spread: 0.9 }) }),
      landCardOf(),
    ].map(landNoComparison)
    expect(new Set(reasons).size).toBe(reasons.length)
  })
})

describe('where it is', () => {
  const zone = landZoneOf('maldonado/la-barra')
  const geo = (precision: 'approximate' | 'shared', around?: true) => ({
    lat: -34.91,
    lng: -54.87,
    precision,
    ...(around && { around }),
  })
  it('draws what the advert publishes, as exactly as it says it', () => {
    expect(landSpot(landCardOf({ geo: geo('approximate') }), zone)).toMatchObject({
      kind: 'point',
      lat: -34.91,
    })
    const around = landSpot(landCardOf({ geo: geo('approximate', true) }), zone)
    expect(around).toEqual({ kind: 'around', lat: -34.91, lng: -54.87, radiusM: 75 })
    // The point of a whole development: wider, and never the middle of the zone in its place.
    const shared = landSpot(landCardOf({ geo: geo('shared', true) }), zone)
    expect(shared).toEqual({ kind: 'shared', lat: -34.91, lng: -54.87, radiusM: 300 })
    expect(landSpot(landCardOf(), zone)).toMatchObject({ kind: 'zone' })
  })
  it('opens the map of the search on its pin, or on the marker of its place', () => {
    expect(landMapTarget(landCardOf({ geo: geo('approximate', true) }))).toBe('infocasas-1')
    expect(landMapTarget(landCardOf({ geo: geo('shared') }))).toBe('maldonado/la-barra')
    expect(landMapTarget(landCardOf())).toBe('maldonado/la-barra')
    expect(landMapTarget(landCardOf({ zone: null }))).toBe('')
  })
  it('draws no map without a point nor a placed zone', () => {
    expect(landSpot(landCardOf(), null)).toBeNull()
    expect(landSpot(landCardOf(), landZoneOf('maldonado/x', { lat: null, lng: null }))).toBeNull()
  })
})

describe('the price over time', () => {
  const at = (day: string, usd: number) => ({ day, usd })
  it('is drawn only when the seller changed it', () => {
    expect(landPriceSeries(landListingOf())).toBeNull()
    expect(landPriceSeries(landListingOf({ history: [at('2026-12-01', 60_000)] }))).toBeNull()
    const moved = landListingOf({ history: [at('2026-12-01', 70_000), at('2026-12-20', 60_000)] })
    expect(landPriceSeries(moved)?.points.map(({ p }) => p)).toEqual([70_000, 60_000])
  })
})

describe('an advert that is gone', () => {
  it('reads its zone from the 404, and only if it looks like one', () => {
    expect(landGoneZone({ statusCode: 404, data: { data: { zone: 'maldonado/la-barra' } } })).toBe(
      'maldonado/la-barra'
    )
    expect(landGoneZone({ data: { zone: 'maldonado/la-barra' } })).toBe('maldonado/la-barra')
    for (const error of [null, undefined, {}, { data: { data: { zone: '<b>' } } }, 'x'])
      expect(landGoneZone(error)).toBe('')
  })
})

describe('the way back', () => {
  it('knows the searches of land in any language, not an advert', () => {
    for (const path of [
      '/terrenos-en-venta-uruguay?zona=rocha/la-paloma',
      '/pt/terrenos-en-venta-uruguay/',
      '/oportunidades-terrenos-uruguay',
      '/en/terrenos-en-venta/punta-del-este',
    ])
      expect(landIsSearch(path), path).toBe(true)
    for (const path of ['/terrenos-en-venta-uruguay/infocasas-1', '/', '/chairs', null, 3])
      expect(landIsSearch(path), String(path)).toBe(false)
  })
})

it('dates the cadastre with the edition the job reads', () => {
  const file = new URL('../../../classes/terrenos/localities.json', import.meta.url)
  const { cadastreEdition } = JSON.parse(readFileSync(file, 'utf8')) as { cadastreEdition: string }
  const month = new Intl.DateTimeFormat('es', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${cadastreEdition}-01T00:00:00Z`))
  expect(readApp('components/land/Growth.vue')).toContain(`Catastro de ${month}`)
})
