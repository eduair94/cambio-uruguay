import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { carsPageParams, normalizeCarsQuery } from '../../utils/cars'
import { computerNormalizeQuery, computerQueryParams } from '../../utils/computadoras'
import { cortacespedNormalizeQuery, cortacespedQueryParams } from '../../utils/cortacesped'
import { landNormalizeQuery, landQueryParams } from '../../utils/land'
import { isMarketSeriesKey } from '../../utils/marketSeries'
import { motoNormalizeQuery, motoQueryParams } from '../../utils/motos'
import { phoneNormalizeQuery, phoneQueryParams } from '../../utils/phoneDirectory'
import { pageTitle } from '../../utils/pageSeo'
import { PROPERTY_MACRO_ZONES } from '../../utils/propertyMacroZones'
import {
  isPropertySalesSearch,
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
} from '../../utils/propertySales'
import { propertySalesStages } from '../../utils/propertySalesQuery'
import { rentalReturnPath } from '../../utils/rentalPresentation'
import { normalizeRentalQuery, rentalQueryToParams } from '../../utils/rentals'
import { SEARCH_LANDINGS } from '../../utils/searchLandings/all'
import { CAR_LANDINGS } from '../../utils/searchLandings/cars'
import {
  COMPUTER_LANDINGS,
  LAPTOPS_LANDING,
  LAPTOP_LANDINGS,
} from '../../utils/searchLandings/computers'
import {
  landingAt,
  landingDescription,
  landingIndexable,
  landingLocation,
  landingQuery,
  type SearchLanding,
} from '../../utils/searchLandings/core'
import {
  landingPriceFaq,
  landingPriceLines,
  type LandingPriceValue,
} from '../../utils/searchLandings/housing'
import { LAND_LANDINGS } from '../../utils/searchLandings/land'
import { MOTO_LANDINGS } from '../../utils/searchLandings/motos'
import { MOWER_LANDINGS } from '../../utils/searchLandings/mowers'
import { PHONE_LANDINGS } from '../../utils/searchLandings/phones'
import { RENTAL_LANDINGS } from '../../utils/searchLandings/rentals'
import {
  APARTMENT_LANDINGS,
  HOUSE_LANDINGS,
  PRESALE_LANDING,
  RENT_DEALS_LANDING,
} from '../../utils/searchLandings/sales'
import { TECNOLOGIA_LANDINGS } from '../../utils/searchLandings/tecnologia'
import { isSpanishOnlyRoute } from '../../utils/localizedRoutes'
import {
  TECNOLOGIA_CATEGORIES,
  tecnologiaNormalizeQuery,
  tecnologiaQueryParams,
} from '../../utils/tecnologia'

const APP = join(__dirname, '..', '..')
const at = (landings: readonly SearchLanding[], path: string) => landingAt(landings, path)!

/** What each directory writes in the URL for a set of filters. */
const FAMILIES: ReadonlyArray<
  [string, readonly SearchLanding[], (filters: Record<string, string>) => Record<string, string>]
> = [
  [
    'ventas',
    [...HOUSE_LANDINGS, ...APARTMENT_LANDINGS, RENT_DEALS_LANDING, PRESALE_LANDING],
    filters => propertySalesQueryToParams(normalizePropertySalesQuery(filters)),
  ],
  ['alquileres', RENTAL_LANDINGS, filters => rentalQueryToParams(normalizeRentalQuery(filters))],
  [
    'computadoras',
    [LAPTOPS_LANDING, ...LAPTOP_LANDINGS, ...COMPUTER_LANDINGS],
    filters => computerQueryParams(computerNormalizeQuery(filters)),
  ],
  ['autos', CAR_LANDINGS, filters => carsPageParams(normalizeCarsQuery(filters))],
  ['motos', MOTO_LANDINGS, filters => motoQueryParams(motoNormalizeQuery(filters))],
  [
    'cortadoras',
    MOWER_LANDINGS,
    filters => cortacespedQueryParams(cortacespedNormalizeQuery(filters)),
  ],
  ['celulares', PHONE_LANDINGS, filters => phoneQueryParams(phoneNormalizeQuery(filters))],
  ['terrenos', LAND_LANDINGS, filters => landQueryParams(landNormalizeQuery(filters))],
  ...TECNOLOGIA_CATEGORIES.filter(category => TECNOLOGIA_LANDINGS[category].length).map(
    (category): (typeof FAMILIES)[number] => [
      category,
      TECNOLOGIA_LANDINGS[category],
      filters => tecnologiaQueryParams(tecnologiaNormalizeQuery(filters, category)),
    ]
  ),
]

describe('the registry of search pages', () => {
  // A preset its directory writes some other way would never match: every search made from the page
  // would leave it, and the page would show the directory without the filter.
  it.each(FAMILIES)(
    '%s: every preset is what the directory writes in the URL',
    (_, list, write) => {
      for (const landing of list)
        expect(write({ ...landing.filters }), landing.path).toEqual(landing.filters)
    }
  )

  it('has one page per address and per search', () => {
    const paths = SEARCH_LANDINGS.map(landing => landing.path)
    expect(new Set(paths).size).toBe(paths.length)
    const searches = FAMILIES.flatMap(([family, list]) =>
      list.map(({ filters }) => family + JSON.stringify(Object.entries(filters).sort()))
    )
    expect(new Set(searches).size).toBe(searches.length)
    expect(searches).toHaveLength(SEARCH_LANDINGS.length)
  })

  it('writes titles and descriptions that fit in a result', () => {
    const titles = SEARCH_LANDINGS.map(landing => landing.title)
    expect(new Set(titles).size).toBe(titles.length)
    for (const landing of SEARCH_LANDINGS) {
      expect(pageTitle(landing.title).length, landing.title).toBeLessThanOrEqual(60)
      expect(landingDescription(landing, 1234).length, landing.path).toBeLessThanOrEqual(200)
    }
  })

  it('tells the reader what to look at in each place that sells land', () => {
    for (const landing of LAND_LANDINGS) {
      expect(landing.title.length, landing.title).toBeLessThanOrEqual(43)
      expect(landingDescription(landing, 1234).length, landing.path).toBeLessThanOrEqual(155)
      expect(landing.lead.length, landing.path).toBeLessThanOrEqual(270)
    }
    const leads = LAND_LANDINGS.map(landing => landing.lead)
    expect(new Set(leads).size).toBe(leads.length)
  })

  it('asks for price cohorts that can exist, at most thirty', () => {
    for (const { path, prices } of SEARCH_LANDINGS) {
      if (!prices) continue
      expect(prices.rows.length, path).toBeLessThanOrEqual(30)
      for (const row of prices.rows) expect(isMarketSeriesKey(row.key), row.key).toBe(true)
    }
  })

  it('has a page file behind every address, in Spanish only except the ones that are in the menu', () => {
    const file = (path: string) => {
      const [, first, second] = path.split('/')
      if ([RENT_DEALS_LANDING.path, PRESALE_LANDING.path].includes(path))
        return `pages/${first}.vue`
      if (!second) return `pages/${first}/index.vue`
      const prefix = /^(?:motos|celulares)-/.exec(second)?.[0]
      if (prefix) return `pages/${first}/${prefix}[busqueda].vue`
      if (second.startsWith('en-')) return `pages/${first}/en-[departamento].vue`
      return `pages/${first}/${first!.endsWith('-en-venta') ? '[zona]' : '[busqueda]'}.vue`
    }
    const inMenu = [LAPTOPS_LANDING.path, RENT_DEALS_LANDING.path, PRESALE_LANDING.path]
    for (const { path } of SEARCH_LANDINGS) {
      expect(existsSync(join(APP, file(path))), path).toBe(true)
      const spanishOnly = readFileSync(join(APP, file(path)), 'utf8').includes(
        "defineI18nRoute({ locales: ['es'] })"
      )
      expect(spanishOnly, path).toBe(!inMenu.includes(path))
      expect(isSpanishOnlyRoute(path), path).toBe(spanishOnly)
    }
  })
})

describe('moving from a search page', () => {
  const pocitos = at(HOUSE_LANDINGS, '/casas-en-venta/pocitos')
  const DIRECTORY = '/venta-viviendas-uruguay'

  it('stays while its preset stands, and the URL carries only what was added', () => {
    expect(
      landingLocation(pocitos, DIRECTORY, { ...pocitos.filters, bedrooms: '3', page: '2' })
    ).toEqual({ path: pocitos.path, query: { bedrooms: '3', page: '2' } })
  })

  it('goes to the directory with the whole search once a preset filter changes or is removed', () => {
    const { neighborhood: _gone, ...rest } = pocitos.filters
    expect(landingLocation(pocitos, DIRECTORY, rest)).toEqual({ path: DIRECTORY, query: rest })
    const other = { ...pocitos.filters, type: 'apartamento' }
    expect(landingLocation(pocitos, DIRECTORY, other)).toEqual({ path: DIRECTORY, query: other })
  })

  it('reads the preset plus the query of the address, which wins', () => {
    expect(landingQuery(pocitos, { bedrooms: '3' })).toEqual({ ...pocitos.filters, bedrooms: '3' })
    expect(landingQuery(pocitos, { type: 'apartamento' }).type).toBe('apartamento')
    const plain = { bedrooms: '3' }
    expect(landingQuery(undefined, plain)).toBe(plain)
  })

  it('is indexed only at its own address and with adverts', () => {
    expect(landingIndexable({}, 10)).toBe(true)
    expect(landingIndexable({}, 9)).toBe(false)
    expect(landingIndexable({ page: '2' }, 500)).toBe(false)
    expect(landingIndexable({ utm_source: 'x', gclid: '1' }, 500)).toBe(true)
    expect(landingIndexable({ utm_source: 'x', page: '2' }, 500)).toBe(false)
  })

  it('is the way back from a rental advert', () => {
    expect(rentalReturnPath('/alquileres-uruguay/salto?bedrooms=2')).toBe(
      '/alquileres-uruguay/salto?bedrooms=2#rental-results'
    )
    expect(rentalReturnPath('/en/alquileres-uruguay/salto')).toBeNull()
    expect(rentalReturnPath('/alquileres-uruguay/salto/otra')).toBeNull()
  })

  it('keeps the brand as written in the description', () => {
    const noun = (path: string) => landingAt(SEARCH_LANDINGS, path)?.noun
    expect(noun('/laptops-usadas-uruguay/macbook')).toBe('MacBook usadas')
    expect(noun('/laptops-usadas-uruguay/hp')).toBe('laptops HP usadas')
    expect(noun('/computadoras-usadas-uruguay/pc-gamer')).toBe('PC gamer usadas')
  })

  it('is the way back from a sale advert', () => {
    for (const url of [
      '/venta-viviendas-uruguay?type=casa',
      '/en/venta-viviendas-uruguay',
      '/casas-en-venta/pocitos?bedrooms=3',
      '/apartamentos-en-venta',
    ])
      expect(isPropertySalesSearch(url), url).toBe(true)
    for (const url of ['/venta-viviendas-uruguay/infocasas-1', '/alquileres-uruguay/salto', '//x'])
      expect(isPropertySalesSearch(url), url).toBe(false)
  })
})

describe('zones of the sales directory', () => {
  const read = (input: Record<string, unknown>) => {
    const { zone, department, neighborhood } = normalizePropertySalesQuery(input)
    return { zone, department, neighborhood }
  }

  it('sets its department and gives way to a narrower or a contradicting place', () => {
    expect(read({ zone: 'punta-del-este' })).toEqual({
      zone: 'punta-del-este',
      department: 'Maldonado',
      neighborhood: '',
    })
    expect(
      read({ zone: 'punta-del-este', department: 'Maldonado', neighborhood: 'Golf' }).zone
    ).toBe('')
    expect(read({ zone: 'punta-del-este', department: 'Canelones' }).zone).toBe('')
    expect(read({ zone: 'atlantis' }).zone).toBe('')
  })

  it('matches any of its neighbourhoods', () => {
    const [first] = propertySalesStages(
      normalizePropertySalesQuery({ zone: 'parque-del-plata' }),
      40
    )
    expect(first!.$match).toMatchObject({
      department: 'Canelones',
      neighborhood: { $in: ['Parque del Plata', 'Parque del Plata Sur', 'Parque del Plata Norte'] },
    })
  })

  it('has no repeated neighbourhood', () => {
    for (const { neighborhoods } of PROPERTY_MACRO_ZONES)
      expect(new Set(neighborhoods).size).toBe(neighborhoods.length)
  })
})

describe('the price table of a housing page', () => {
  const landing = at(HOUSE_LANDINGS, '/casas-en-venta/pocitos')
  const value = (bedrooms: string, med: number, extra: Partial<LandingPriceValue> = {}) => ({
    key: `venta|USD|casa|${bedrooms}|b:montevideo:pocitos`,
    day: '2026-12-25',
    n: 20,
    p25: med - 50_000,
    med,
    p75: med + 50_000,
    m2: null,
    ...extra,
  })

  it('keeps the declared order and drops what has no price', () => {
    const lines = landingPriceLines(landing.prices!, [value('3', 400_000), value('any', 380_000)])
    expect(lines.map(line => line.label)).toEqual(['Todos', '3 dormitorios'])
  })

  it('answers with the same figures the table prints', () => {
    const lines = landingPriceLines(landing.prices!, [
      value('any', 380_000, { m2: 2100, n: 63 }),
      value('2', 300_000),
      value('3', 400_000),
    ])
    const faq = landingPriceFaq(landing, lines)
    expect(faq.map(item => item.id)).toEqual([
      'precio-tipico',
      'precio-metro',
      'precio-dormitorios',
    ])
    expect(faq[0]!.answer).toContain('63 avisos')
    expect(faq[0]!.answer).toContain('380.000')
    expect(faq[2]!.answer).toContain('2 dormitorios, ')
    expect(landingPriceFaq(landing, [])).toEqual([])
  })

  it('names the cheapest and the dearest neighbourhood of a zone', () => {
    const zone = at(HOUSE_LANDINGS, '/casas-en-venta/ciudad-de-la-costa')
    const row = (slug: string, med: number) => ({
      ...value('any', med),
      key: `venta|USD|casa|any|b:canelones:${slug}`,
    })
    const [item] = landingPriceFaq(
      zone,
      landingPriceLines(zone.prices!, [
        row('solymar', 250_000),
        row('el-pinar', 210_000),
        row('lagomar', 300_000),
      ])
    )
    expect(item!.answer).toMatch(/más baja está en El Pinar.*más alta en Lagomar/)
  })
})
