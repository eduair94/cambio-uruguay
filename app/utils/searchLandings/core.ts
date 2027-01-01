// A search page: one of the site's directories with a filter already set, at an address of its own
// (`/casas-en-venta/pocitos`, `/laptops-usadas-uruguay`).
//
// WHY. Every filtered URL of a directory is `noindex`: `?type=casa&neighborhood=Pocitos` is one of
// millions of combinations. So nobody searching «casas en venta en Pocitos» could land here. These
// lists hold only the combinations people search (DataForSEO, 25/12/2026) that also have adverts.
// Adding one: docs/app/PAGINAS_DE_BUSQUEDA.md.
//
// PURE module: no Vue or Nuxt, relative imports only (the sitemap and the tests read it too).

/** One cohort of the price table: a row of `/api/market-series/latest`. */
export interface LandingPriceRow {
  readonly label: string
  /** Market series key, e.g. `venta|USD|casa|3|b:montevideo:pocitos`. */
  readonly key: string
}

export interface LandingPrices {
  readonly heading: string
  /** What the rows are: «Dormitorios», «Barrio». */
  readonly column: string
  readonly rows: readonly LandingPriceRow[]
}

export interface SearchLanding {
  /** The address, without locale. */
  readonly path: string
  /** The preset, exactly as its directory writes it in the URL. */
  readonly filters: Readonly<Record<string, string>>
  /** H1, breadcrumb and link label. */
  readonly name: string
  /** `<title>` without the brand. */
  readonly title: string
  /** What the page covers, under the H1. */
  readonly lead: string
  /** Follows the live count in the meta description: «63 casas… ». */
  readonly pitch: string
  /** The adverts, in plural: «casas en venta en Pocitos». */
  readonly noun: string
  readonly prices?: LandingPrices
  /** Other ways of asking for it in the site search: «placa madre» for the mothers. */
  readonly keywords?: readonly string[]
}

/** Fewer adverts than this and the page stays out of the index until there are more. */
export const LANDING_MINIMUM = 10

/** What the directory reads on a landing: the preset plus whatever the reader added. */
export function landingQuery<Q extends Record<string, unknown>>(
  landing: SearchLanding | undefined,
  query: Q
): Record<string, unknown> {
  return landing ? { ...landing.filters, ...query } : query
}

/**
 * Where a search goes from a landing. While the preset stands, the reader stays on it and the URL
 * carries only what they added; once a preset filter changes, the search belongs to the directory.
 */
export function landingLocation(
  landing: SearchLanding | undefined,
  directory: string,
  params: Readonly<Record<string, string>>
): { path: string; query: Record<string, string> } {
  if (!landing || Object.entries(landing.filters).some(([key, value]) => params[key] !== value))
    return { path: directory, query: { ...params } }
  return {
    path: landing.path,
    query: Object.fromEntries(Object.entries(params).filter(([key]) => !(key in landing.filters))),
  }
}

/** What an ad, a newsletter or a network adds to a link: it filters nothing. */
const TRACKING = /^(?:utm_\w+|gclid|fbclid)$/

/** Indexed only as it is linked: no extra filter, no page 2, and enough adverts to be an answer. */
export function landingIndexable(query: Record<string, unknown>, total: number): boolean {
  return total >= LANDING_MINIMUM && Object.keys(query).every(key => TRACKING.test(key))
}

export function landingDescription(landing: SearchLanding, total: number): string {
  const subject =
    total > 0
      ? `${total.toLocaleString('es-UY')} ${landing.noun}`
      : landing.noun.charAt(0).toUpperCase() + landing.noun.slice(1)
  return `${subject}${landing.pitch}`
}

/** Which directory answers at the address of a search page. Order does not matter. */
const LANDING_DIRECTORIES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^\/(?:casas|apartamentos)-en-venta(?:\/[^/]+)?$/, '/venta-viviendas-uruguay'],
  [
    /^\/(?:oportunidades-compra-para-alquilar|apartamentos-en-pozo)-uruguay$/,
    '/venta-viviendas-uruguay',
  ],
  [/^\/(?:terrenos-en-venta\/[^/]+|(?:chacras|campos)-en-venta)$/, '/terrenos-en-venta-uruguay'],
  [/^\/alquileres-uruguay\/[^/]+$/, '/alquileres-uruguay'],
  [/^\/laptops-usadas-uruguay(?:\/[^/]+)?$/, '/computadoras-usadas-uruguay'],
  [/^\/computadoras-usadas-uruguay\/[^/]+$/, '/computadoras-usadas-uruguay'],
  [/^\/autos-usados-uruguay\/en-[^/]+$/, '/autos-usados-uruguay'],
  [/^\/motos-usadas-uruguay\/motos-[^/]+$/, '/motos-usadas-uruguay'],
  [/^\/celulares-uruguay\/celulares-[^/]+$/, '/celulares-uruguay'],
  [/^\/cortadoras-de-cesped-uruguay\/[^/]+$/, '/cortadoras-de-cesped-uruguay'],
  [/^\/consolas-uruguay\/[^/]+$/, '/consolas-uruguay'],
  [/^\/tablets-uruguay\/[^/]+$/, '/tablets-uruguay'],
  [/^\/monitores-uruguay\/[^/]+$/, '/monitores-uruguay'],
  [/^\/smartwatches-uruguay\/[^/]+$/, '/smartwatches-uruguay'],
  [/^\/lectores-de-libros-uruguay\/[^/]+$/, '/lectores-de-libros-uruguay'],
  [/^\/cuatriciclos-uruguay\/[^/]+$/, '/cuatriciclos-uruguay'],
  [
    /^\/residenciales-para-adultos-mayores-uruguay\/[^/]+$/,
    '/residenciales-para-adultos-mayores-uruguay',
  ],
  [/^\/negocios-uruguay\/[^/]+(?:\/[^/]+)?$/, '/negocios-uruguay'],
  [/^\/services-oficiales-de-autos-uruguay\/[^/]+$/, '/services-oficiales-de-autos-uruguay'],
]

/** The directory behind a search page, or `path` itself: for rules written per directory. */
export function searchLandingDirectory(path: string): string {
  return LANDING_DIRECTORIES.find(([address]) => address.test(path))?.[1] ?? path
}

export function landingAt(
  landings: readonly SearchLanding[],
  path: string
): SearchLanding | undefined {
  const clean = path.replace(/\/+$/, '')
  return landings.find(landing => landing.path === clean)
}
