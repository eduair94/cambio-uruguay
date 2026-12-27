import { generateRobotsTxt, matchPathToRule, normalizeGroup } from '@nuxtjs/robots/util'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { withCrawlDelay } from '../../server/utils/robotsCrawlDelay'
import { PREFIXED_LOCALE_CODES } from '../../utils/locales'

// @nuxtjs/sitemap checks EVERY sitemap URL against the robots rules (getPathRobotConfig), one
// rule at a time, and the module's matcher allocates an array per rule. With `autoI18n` the
// module copied each rule under the 35 locale prefixes: 776 rules in the wildcard group, measured
// at 41–47 s of synchronous CPU per 10.000 URLs — the site worker answered nothing else while a
// sitemap was being built (2026-11-06: a used-car advert took 10–74 s, es-ES.xml answered 524).
// One `/*/…` rule per path says the same thing to every crawler that reads robots.txt.

type Group = { userAgent: string[]; allow?: string[]; disallow?: string[] }
let robots: { autoI18n?: unknown; allow: string[]; disallow: string[]; groups: Group[] }

beforeAll(async () => {
  vi.stubGlobal('defineNuxtConfig', (value: unknown) => value)
  try {
    robots = ((await import('../../nuxt.config')).default as unknown as { robots: typeof robots })
      .robots
  } finally {
    vi.unstubAllGlobals()
  }
})

const groups = () => [
  normalizeGroup({ userAgent: ['*'], allow: robots.allow, disallow: robots.disallow }),
  ...robots.groups.map(group => normalizeGroup(group)),
]
const blocked = (group: ReturnType<typeof normalizeGroup>, path: string) => {
  const rule = matchPathToRule(path, group._rules)
  return Boolean(rule && !rule.allow)
}
const underEveryLocale = (path: string) => [
  path,
  ...PREFIXED_LOCALE_CODES.map(code => `/${code}${path}`),
]

// Pages that answer in every locale (compactRoutes) and must never be crawled.
const PRIVATE_PAGES = [
  '/estadisticas-de-busqueda',
  '/estadisticas-por-pagina',
  '/estadisticas-de-uso',
  '/opinion-alquileres',
  '/opiniones-alquileres',
  '/contactos-comerciales',
  '/ranking-usuarios-charruadevs',
]
const PUBLIC_PATHS = [
  '/',
  '/autos-usados-uruguay',
  '/autos-usados-uruguay/precios/chevrolet-onix',
  '/autos-usados-uruguay/marcas/chevrolet',
  '/autos-usados-uruguay/hasta-10000-dolares',
  '/alquileres-uruguay',
  '/guias/como-comprar-dolares',
  '/historico',
  '/casa/brou',
  '/sucursales',
  '/desarrolladores',
  '/avanzado',
  '/estadisticas-del-sitio',
  '/opiniones',
  '/api-docs',
  '/_nuxt/entry.js',
  // `/*/estadisticas-de-busqueda` also prefixes the private page's own chunk; a public page's
  // chunk must stay fetchable, or Google renders that page without its styles.
  '/_nuxt/estadisticas-del-sitio.C10v4Roa.css',
  '/_nuxt/autos-usados-uruguay.BfV47F8x.js',
]

describe('robots.txt rules', () => {
  it('are not multiplied by the locales: every rule is written once', () => {
    expect(robots.autoI18n).toBe(false)
  })

  // The ceiling is the measured problem (776 rules), not a target: each private page costs two
  // rules (`/x` and `/*/x`) and 26 was the 24 of 2026-11-06 plus /estadisticas-de-uso (2026-11-20).
  // 29 adds the advert comparison with a selection (2026-11-21) and the API block with its open-data
  // exception (`/api/` + `/api/datos/`, 2026-11-22): still two orders of magnitude under 776.
  // 31 adds the moto adverts translated and the moto comparison with a selection (2026-11-23).
  // 32 adds the property advertiser's phone, `/api/property-contact/` (2026-12-09).
  // 33 adds the translated discount locales, `/*/descuentos-con-tarjeta-uruguay/local/`
  // (2026-12-21). Cost per rule, from the 776-rule measurement: ~45 s / 776 ≈ 0,06 s per 10.000
  // sitemap URLs, so one more rule is noise next to the 22.442 bot requests it stops.
  // 34 adds the phone a seller wrote in an advert, `/api/advert-contact/` (2026-12-23): the search
  // engines keep the API, so without its own rule Googlebot could ask for a number.
  // 35 opens the translated make pages, `/*/autos-usados-uruguay/marcas/` (2026-12-26): they hang from
  // the prefix the translated adverts close, and the Portuguese ones are canonical. Same cost per rule
  // as above, ~0,06 s per 10.000 URLs.
  // A prefix shared by two private pages (`/estadisticas-de-`) would fit under 24, but it would also
  // block any future public `/estadisticas-de-…` page in silence, so each one keeps its own line.
  it('keep the wildcard group small enough to test every sitemap URL against', () => {
    const [wildcard] = groups()
    expect(wildcard._rules.length).toBeLessThanOrEqual(35)
    for (const group of groups()) expect(group._rules.length).toBeLessThanOrEqual(35)
  })

  // Clarity's bot activity, 2026-11-21: 4.390 bot requests to /api/ in one day, mostly AhrefsBot,
  // Applebot and OpenAI. The engines that RENDER pages keep the API (a blocked call is a part of the
  // page indexed empty); everyone keeps the open data.
  it('close the site API to crawlers that do not render pages, never to Googlebot or Bingbot', () => {
    const [wildcard, ai, renderers] = groups()
    const api = ['/api/rentals/zone-profile', '/api/branches', '/api/rentals']
    for (const group of [wildcard, ai]) {
      expect(api.filter(path => !blocked(group, path))).toEqual([])
      expect(blocked(group, '/api/datos/alquileres')).toBe(false)
      expect(blocked(group, '/api/datos')).toBe(false)
    }
    const agents = (group: { userAgent: string[] }) => group.userAgent.map(ua => ua.toLowerCase())
    expect(agents(renderers)).toEqual(expect.arrayContaining(['googlebot', 'bingbot']))
    expect(agents(ai)).not.toContain('bingbot')
    expect(api.filter(path => blocked(renderers, path))).toEqual([])
    expect(blocked(renderers, '/api/datos/alquileres')).toBe(false)
    // The search-engine group still gets every private page and the seller phone.
    const privateOpen = PRIVATE_PAGES.filter(path => !blocked(renderers, path))
    expect(privateOpen).toEqual([])
    expect(blocked(renderers, '/api/cars/contact/ml-MLU1')).toBe(true)
    expect(blocked(renderers, '/api/property-contact/rent/casa-en-pocitos')).toBe(true)
    expect(blocked(renderers, '/api/advert-contact/fb%3A900000006')).toBe(true)
  })

  it('block each private page, bare and under every locale prefix', () => {
    const [wildcard] = groups()
    const open = PRIVATE_PAGES.flatMap(underEveryLocale)
      .flatMap(path => [path, `${path}/`])
      .filter(path => !blocked(wildcard, path))
    expect(open).toEqual([])
  })

  it('block admin, server internals and the advertiser phones in every group', () => {
    for (const group of groups()) {
      const open = [
        ...underEveryLocale('/admin/'),
        ...underEveryLocale('/server/x'),
        '/api/cars/contact/ml-MLU1',
        '/api/property-contact/sale/casa-en-pocitos',
        '/api/advert-contact/ml%3AMLU900000006',
      ].filter(path => !blocked(group, path))
      expect(open).toEqual([])
    }
    expect(blocked(groups()[0], '/api-reference')).toBe(true)
  })

  // A used-car advert is noindex in every language and expires within weeks. Since every page
  // answers in every locale, ClaudeBot alone asked for 3.729 translated adverts on 2026-11-06
  // (none the day before), each one a full SSR. The Spanish advert stays crawlable: noindex,
  // follow is how its links reach the model pages.
  it('keep crawlers out of the translated used-car adverts, and only those', () => {
    for (const group of groups()) {
      const adverts = ['/autos-usados-uruguay/fb-1561585904936621', '/autos-usados-uruguay/ml-MLU1']
      const open = adverts
        .flatMap(path => PREFIXED_LOCALE_CODES.map(code => `/${code}${path}`))
        .filter(path => !blocked(group, path))
      expect(open).toEqual([])
      expect(adverts.filter(path => blocked(group, path))).toEqual([])
      // `/*/autos-usados-uruguay/` also prefixes the share cards of the directory and the model
      // pages: social crawlers read the wildcard group (caught on the access log, 2026-11-06).
      const cards = [
        '/__og-image__/image/autos-usados-uruguay/og.png',
        '/__og-image__/image/en/autos-usados-uruguay/og.png',
        '/__og-image__/image/fr/autos-usados-uruguay/precios/chevrolet-onix/og.png',
      ]
      expect(cards.filter(path => blocked(group, path))).toEqual([])
    }
  })

  // Every car card links to a comparison of its own advert (`?autos=<key>`, noindex): one URL per
  // advert for crawlers to fetch. The selection is closed, the bare comparison page is not.
  it('keep crawlers out of the advert comparisons with a selection, not out of the page', () => {
    for (const group of groups()) {
      expect(blocked(group, '/autos-usados-uruguay/comparar?autos=ml-MLU1513098568')).toBe(true)
      expect(blocked(group, '/autos-usados-uruguay/comparar?autos=fb-1,julio-26444')).toBe(true)
      expect(blocked(group, '/autos-usados-uruguay/comparar')).toBe(false)
    }
  })

  // Motos copió la forma de autos el 2026-11-23: ficha por aviso y comparador con selección.
  it('close the translated moto adverts and the moto comparison selection, not the pages', () => {
    for (const group of groups()) {
      expect(blocked(group, '/fr/motos-usadas-uruguay/aviso/ml-MLU1544194156')).toBe(true)
      expect(blocked(group, '/motos-usadas-uruguay/comparar?motos=ml-MLU1544194156')).toBe(true)
      expect(blocked(group, '/motos-usadas-uruguay/aviso/ml-MLU1544194156')).toBe(false)
      expect(blocked(group, '/motos-usadas-uruguay/comparar')).toBe(false)
      expect(blocked(group, '/en/motos-usadas-uruguay/yumbo-gtr-125')).toBe(false)
      expect(blocked(group, '/motos-usadas-uruguay')).toBe(false)
    }
  })

  // Computadoras (2026-11-24): la ficha de cada aviso traducida se cierra; el directorio, la ficha
  // española y la tabla de componentes quedan abiertos en todos los idiomas.
  it('close the translated computer adverts, not the pages', () => {
    for (const group of groups()) {
      expect(blocked(group, '/fr/computadoras-usadas-uruguay/aviso/fb-1234567890')).toBe(true)
      expect(blocked(group, '/computadoras-usadas-uruguay/aviso/fb-1234567890')).toBe(false)
      expect(blocked(group, '/computadoras-usadas-uruguay')).toBe(false)
      expect(blocked(group, '/en/computadoras-usadas-uruguay')).toBe(false)
      expect(blocked(group, '/precios-componentes-pc-uruguay')).toBe(false)
      expect(blocked(group, '/armar-pc-uruguay')).toBe(false)
      expect(blocked(group, '/componentes-pc-uruguay')).toBe(false)
      expect(blocked(group, '/analisis-computadoras-uruguay')).toBe(false)
    }
  })

  // Descuentos (2026-12-21): la ficha de cada local traducida se cierra (ninguna es indexable); la
  // española, el hub, las marcas y los rubros quedan abiertos en todos los idiomas.
  it('close the translated discount locales, not the Spanish ones nor the other pages', () => {
    for (const group of groups()) {
      expect(blocked(group, '/de/descuentos-con-tarjeta-uruguay/local/farmashop-001')).toBe(true)
      expect(blocked(group, '/pt/descuentos-con-tarjeta-uruguay/local/pet%2B-001')).toBe(true)
      expect(blocked(group, '/descuentos-con-tarjeta-uruguay/local/farmashop-001')).toBe(false)
      expect(blocked(group, '/descuentos-con-tarjeta-uruguay')).toBe(false)
      expect(blocked(group, '/en/descuentos-con-tarjeta-uruguay')).toBe(false)
      expect(blocked(group, '/pt/descuentos-con-tarjeta-uruguay/marca/farmashop')).toBe(false)
      expect(blocked(group, '/de/descuentos-con-tarjeta-uruguay/rubro/farmacias')).toBe(false)
      expect(blocked(group, '/descuentos-con-tarjeta-uruguay/itau')).toBe(false)
    }
  })

  // Los directorios traducidos con filtros (2026-12-21): cada combinación por idioma es un render
  // sin caché cuya canónica es la página sin query. Sólo para los rastreadores de IA: los
  // buscadores casi no los piden y los robots de las redes (grupo `*`) necesitan la tarjeta.
  it('close the translated directories with filters to AI crawlers only', () => {
    const [wildcard, ai, renderers] = groups()
    const filtered = [
      '/no/autos-usados-uruguay?model=nissan-versa&yearMax=2015&yearMin=2015',
      '/hr/venta-viviendas-uruguay?agency=infocasas%3A133834',
      '/de/terrenos-en-venta-uruguay?tipo=chacra',
      '/de/descuentos-con-tarjeta-uruguay?banco=bbva',
      '/pt/cuanto-vale-mi-auto-uruguay?marca=fiat',
    ]
    expect(filtered.filter(path => !blocked(ai, path))).toEqual([])
    for (const group of [wildcard, renderers]) {
      expect(filtered.filter(path => blocked(group, path))).toEqual([])
    }
    // Abiertos: la página sin query, la española con filtros y la paginación de alquileres.
    const open = [
      ...filtered.map(path => path.split('?')[0]!),
      '/autos-usados-uruguay?model=nissan-versa',
      '/descuentos-con-tarjeta-uruguay?banco=bbva',
      '/pt/alquileres-uruguay?page=2',
    ]
    expect(open.filter(path => blocked(ai, path))).toEqual([])
  })

  // Los repuestos con filtros (2026-12-21): cada marca enlaza una URL noindex por pieza.
  it('close the car parts filters to AI crawlers, not the directory nor the brand pages', () => {
    const [wildcard, ai, renderers] = groups()
    const filtered = [
      '/repuestos-de-autos-uruguay?pagina=2',
      '/repuestos-de-autos-uruguay/fiat?pieza=capot',
      '/pt/repuestos-de-autos-uruguay/fiat?modelo=fiat-uno%2Cfiat-palio&anio=2015',
    ]
    expect(filtered.filter(path => !blocked(ai, path))).toEqual([])
    for (const group of [wildcard, renderers]) {
      expect(filtered.filter(path => blocked(group, path))).toEqual([])
    }
    expect(filtered.map(path => path.split('?')[0]!).filter(path => blocked(ai, path))).toEqual([])
  })

  // ClaudeBot (2026-12-21): ~6 pedidos por segundo sostenidos. La demora va en su propio grupo, con
  // las mismas reglas que el resto de los rastreadores de IA, y no alcanza a ningún otro.
  it('ask ClaudeBot alone for a crawl delay, under the same rules as the other AI crawlers', () => {
    const own = robots.groups.filter(group => group.userAgent.includes('ClaudeBot'))
    const others = robots.groups.find(group => group.userAgent.includes('GPTBot'))!
    expect(own).toHaveLength(1)
    expect(own[0]!.userAgent).toEqual(['ClaudeBot'])
    expect(own[0]!.allow).toEqual(others.allow)
    expect(own[0]!.disallow).toEqual(others.disallow)

    const before = generateRobotsTxt({ groups: groups(), sitemaps: [] })
    const after = withCrawlDelay(before)
    expect(after.match(/crawl-delay/gi)).toHaveLength(1)
    expect(after).toContain('User-agent: ClaudeBot\nCrawl-delay: 1\nAllow: /\n')
    expect(after.replace('Crawl-delay: 1\n', '')).toBe(before)
  })

  it('never put a crawl delay on a group shared with another crawler', () => {
    const shared = 'User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /x'
    expect(withCrawlDelay(shared)).toBe(shared)
  })

  it('never block a public page, in any locale, for any group', () => {
    for (const group of groups()) {
      const closed = PUBLIC_PATHS.flatMap(underEveryLocale).filter(path => blocked(group, path))
      expect(closed).toEqual([])
    }
  })
})
