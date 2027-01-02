import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { NOT_IN_MCP } from '../../../mcp/src/data/coverage'
import { unreadParams } from '../../../mcp/src/data/echo'
import { SITE_DATA, SITE_DATA_KEYS } from '../../../mcp/src/data/registry'
import { normalizeCarAdvisorQuery } from '~/utils/carAdvisor'
import { normalizeCarAppraisalQuery } from '~/utils/carAppraisal'
import { normalizeCarCompareQuery } from '~/utils/carCompare'
import { normalizeCarsQuery } from '~/utils/cars'
import { computerNormalizeQuery } from '~/utils/computadoras'
import { normalizeHousingAdvisorQuery } from '~/utils/housingAdvisor'
import { normalizeMinimumWageQuery } from '~/utils/minimumWage'
import { normalizeMotoAppraisalQuery } from '~/utils/motoValuation'
import { motoNormalizeQuery } from '~/utils/motos'
import { premisesQuery } from '~/utils/negocioLocales'
import { nichesQuery } from '~/utils/negocioNichos'
import { marketKeyFromQuery, marketSnapshotPrefix } from '~/utils/openData'
import { pcBuilderQuery } from '~/utils/pcBuilder'
import { propertyEstimateQueryOf } from '~/utils/propertyEstimate'
import { normalizePropertySalesQuery } from '~/utils/propertySales'
import { normalizeRentalBudgetQuery } from '~/utils/rentalBudget'
import { normalizeRentalQuery } from '~/utils/rentals'
import { tiktokUyNormalizeQuery } from '~/utils/tiktokUy'

// RULE OF THE OWNER (2026-12-31): every service of the site is also in the MCP. A new route of
// `server/api` goes in a tool, in mcp/src/data/registry.ts (one line, `get_site_data` does the rest) or
// in mcp/src/data/coverage.ts with the reason it stays out. Routes that write are not looked at here.
const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url))
const filesOf = (path: string) =>
  (readdirSync(root(path), { recursive: true }) as string[])
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => file.endsWith('.ts'))

/** Every route that reads, with `*` for its dynamic parts. */
const FILES = new Map(
  filesOf('app/server/api')
    .filter(file => !/\.(?:post|put|patch|delete)\.ts$/.test(file))
    .map(file => [
      `/api/${file
        .replace(/(\.get)?\.ts$/, '')
        .replace(/(^|\/)index$/, '')
        .replace(/\[[^\]]+\]/g, '*')}`,
      file,
    ])
)
/** What the tools ask for: any "/api/…" in the source of the MCP. */
const asked = [
  ...new Set(
    filesOf('mcp/src')
      .filter(file => file !== 'data/coverage.ts')
      .flatMap(file => [
        ...readFileSync(root(`mcp/src/${file}`), 'utf8').matchAll(/["'`](\/api\/[^"'`?]+)["'`?]/g),
      ])
      .map(([, path]) => path!.replace(/\$?\{[^}]*\}/g, '*'))
  ),
]
const excluded = Object.values(NOT_IN_MCP).flat()
const covers = (rule: string, route: string) =>
  rule.endsWith('/**')
    ? route === rule.slice(0, -3) || route.startsWith(rule.slice(0, -2))
    : route === rule
/** `/api/scenarios/usd` reads `/api/scenarios/*`. */
const reads = (path: string, route: string) =>
  new RegExp(`^${route.replace(/\./g, '\\.').replaceAll('*', '[^/]+')}$`).test(path)
/** The route that answers a path: as in the site, the one with fewer dynamic parts wins. */
const routeOf = (path: string) =>
  [...FILES.keys()]
    .filter(route => reads(path, route))
    .sort((a, b) => a.split('*').length - b.split('*').length)[0]
const read = new Set(asked.map(routeOf))

describe('the MCP reaches the whole site', () => {
  it('has every route in a tool, in the data registry or in the list of exceptions', () => {
    const missing = [...FILES.keys()].filter(
      route => !read.has(route) && !excluded.some(rule => covers(rule, route))
    )
    expect(
      missing,
      'add it to mcp/src/data/registry.ts, or to coverage.ts with its reason'
    ).toEqual([])
  })

  it('has no exception that a tool reads, nor one without a route', () => {
    const exact = excluded.filter(rule => !rule.endsWith('/**'))
    expect(exact.filter(rule => read.has(rule))).toEqual([])
    expect(excluded.filter(rule => ![...FILES.keys()].some(route => covers(rule, route)))).toEqual(
      []
    )
  })
})

describe('the data registry', () => {
  const pages = new Set(
    (readdirSync(root('app/pages'), { recursive: true }) as string[])
      .filter(file => file.endsWith('.vue'))
      .map(
        file =>
          `/${file
            .replaceAll('\\', '/')
            .replace(/\.vue$/, '')
            .replace(/(^|\/)index$/, '')}`
      )
  )
  const fileOf = (api: string) => FILES.get(routeOf(api.replace(/\{\w+\}/g, 'x')) ?? '')

  it('links to pages and routes that exist', () => {
    for (const key of SITE_DATA_KEYS) {
      const { page, api, pageOf = {}, needs = [] } = SITE_DATA[key]
      expect(fileOf(api), `${key}: ${api}`).toBeTruthy()
      for (const address of [page, ...Object.values(pageOf)]) {
        for (const [, name] of address.matchAll(/\{(\w+)\}/g)) expect(needs, key).toContain(name)
        expect(
          [...pages].some(route =>
            new RegExp(
              `^${route.replace(/\/\[\[[^\]]+\]\]/g, '(/[^/]+)?').replace(/\[[^\]^]+\]/g, '[^/]+')}$`
            ).test(address.replace(/\{\w+\}/g, 'x'))
          ),
          `${key}: ${address}`
        ).toBe(true)
      }
    }
  })

  // The site drops a parameter it does not know and answers as if nobody had asked: each one goes
  // through the reader of its route here, and has to change what is asked.
  type Read = (query: Record<string, unknown>) => unknown
  const READERS: Partial<Record<keyof typeof SITE_DATA, Read>> = {
    'donde-vivir': normalizeHousingAdvisorQuery,
    'valor-propiedad': propertyEstimateQueryOf,
    'alquileres-baratos': normalizeRentalBudgetQuery,
    'vivir-con-minimo': normalizeMinimumWageQuery,
    'precios-de-mercado': query => marketSnapshotPrefix({ mercado: 'alquiler', ...query }),
    'serie-de-mercado': query =>
      'modelo' in query || 'anio' in query
        ? marketKeyFromQuery({ mercado: 'autos', modelo: 'volkswagen-gol', ...query })
        : marketKeyFromQuery({
            mercado: 'alquiler',
            ...('barrio' in query && { departamento: 'montevideo' }),
            ...query,
          }),
    'donde-abrir-negocio': nichesQuery,
    'locales-para-negocio': premisesQuery,
    'que-auto-comprar': normalizeCarAdvisorQuery,
    'tasar-auto': normalizeCarAppraisalQuery,
    'comparar-autos': normalizeCarCompareQuery,
    'tasar-moto': normalizeMotoAppraisalQuery,
    'armar-pc': pcBuilderQuery,
    'viviendas-alquiladas': normalizeRentalQuery,
    'viviendas-vendidas': normalizePropertySalesQuery,
    'autos-vendidos': normalizeCarsQuery,
    'motos-vendidas': motoNormalizeQuery,
    'computadoras-vendidas': computerNormalizeQuery,
    'videos-tiktok': tiktokUyNormalizeQuery,
  }
  /** Those whose route answers with the `query` it understood. */
  const ECHO = new Set<string>([
    'donde-vivir',
    'alquileres-baratos',
    'vivir-con-minimo',
    'donde-abrir-negocio',
    'que-auto-comprar',
    'viviendas-vendidas',
  ])
  /** A value for the hints that are written in words. */
  const SAMPLES: Record<string, string> = {
    departamento: 'Salto',
    department: 'Salto',
    zona: 'pocitos',
    zone: 'Pocitos',
    barrio: 'pocitos',
    neighborhood: 'Pocitos',
    dormitorios: '3',
    bedrooms: '3',
    seccion: 'bolsillo',
    bathrooms: '2',
    garage: '1',
    furnished: '1',
    new: '1',
    electrica: '1',
    personas: '5',
    prioridad: 'seguridad',
    plazo: '10',
    page: '2',
    pagina: '2',
    forma: 'dos-sueldos',
    tipo: 'dentistas',
    rubro: 'dentistas',
    marca: 'honda',
    modelo: 'toyota-corolla',
    modelos: 'toyota-corolla',
    anio: '2015',
    cc: '125',
    q: 'esquina',
    area: '60',
    asking: '30000',
    presupuesto: '15000',
    brand: 'toyota',
    model: 'toyota-corolla',
    marcaEquipo: 'lenovo',
    yearMin: '2015',
    yearMax: '2015',
    anioDesde: '2015',
    anioHasta: '2015',
  }
  const ask = (key: keyof typeof SITE_DATA, query: Record<string, string>) =>
    JSON.stringify(READERS[key]!(query))

  it('offers only parameters and values the site reads', () => {
    for (const key of SITE_DATA_KEYS) {
      const { api, params = {}, needs = [] } = SITE_DATA[key]
      for (const name of needs) expect(params, `${key}: ${name}`).toHaveProperty(name)
      const inPath = [...api.matchAll(/\{(\w+)\}/g)].map(match => match[1]!)
      for (const name of inPath) expect(needs, `${key}: ${name}`).toContain(name)
      const source = readFileSync(root(`app/server/api/${fileOf(api)}`), 'utf8')
      for (const [name, hint] of Object.entries(params)) {
        if (inPath.includes(name)) continue
        if (!READERS[key]) {
          expect(source, `${key}: ${name}`).toMatch(new RegExp(`\\b${name}\\b`))
          continue
        }
        const options = /^[\w-]+(?: \| [\w-]+)+$/.test(hint) ? hint.split(' | ') : null
        // Both ends of "número 1 a 9" are read: past them the site drops the number.
        const ends = /^número (\d+) a (\d+)/.exec(hint)?.slice(1)
        const values = options ?? ends ?? [SAMPLES[name] ?? '20000']
        const answers = new Set(values.map(value => ask(key, { [name]: value })))
        // The tool warns about a value that is not in the answer: never about one the site took.
        if (ECHO.has(key))
          for (const value of values)
            expect(
              unreadParams({ [name]: value }, READERS[key]!({ [name]: value })),
              `${key}: ${value}`
            ).toEqual([])
        // All the options but one (the one the site assumes) change the question, and each its own way.
        if (options) expect(answers.size, `${key}: ${name}`).toBe(options.length)
        else expect(answers.has(ask(key, {})), `${key}: ${name}`).toBe(false)
      }
    }
  })
})
