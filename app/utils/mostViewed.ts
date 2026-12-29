// Lo más visto de cada directorio (`/autos-usados-uruguay/mas-vistos`…), su índice y el bloque «Interés»
// de cada ficha. Registro único y cuentas puras. docs/app/MAS_VISTOS.md.
import type { ClosedInfo } from './closedScope'

export const MOST_VIEWED_PATH = '/lo-mas-visto-uruguay'

/** Los días hacia atrás de cada ranking, hoy incluido. Los mismos de classes/directoryviews/types.ts. */
export const VIEW_PERIODS = [7, 30, 90] as const
export type ViewPeriod = (typeof VIEW_PERIODS)[number]
export const DEFAULT_VIEW_PERIOD: ViewPeriod = 30

/** Un modelo comparte directorio con avisos: su id dice cuál es (classes/directoryviews/sources.ts). */
export const MODEL_PREFIX = 'modelo:'

export interface MostViewedPage {
  key: string
  path: string
  /** El directorio. */
  live: string
  liveLabel: string
  icon: string
  crumb: string
  title: string
  lead: string
  description: string
  /** Qué se cuenta: «aviso», «tienda». */
  one: string
  many: string
  /** La página propia de un elemento; null si sólo se ve en su sitio original. */
  itemPath: (id: string) => string | null
  /** A dónde sigue quien le interesó: «al aviso original»; vacío si no se mide. */
  exit: string
  /** Cómo se encuadra la foto cuando manda (components/directory/ListingRow.vue). */
  photo: 'cover' | 'wide' | 'whole' | 'mark'
  /** Se ofrece a buscadores: hay visitas de sobra para que la lista diga algo. */
  indexed: boolean
  /** Su nombre en la barra «En esta sección» y al pie (i18n). */
  navKey: string
}

const under =
  (base: string) =>
  (id: string): string =>
    `${base}/${encodeURIComponent(id)}`
const none = (): null => null
const models =
  (base: string) =>
  (id: string): string | null =>
    id.startsWith(MODEL_PREFIX) ? `${base}/${id.slice(MODEL_PREFIX.length)}` : null

const page = (
  key: string,
  live: string,
  slug: 'mas-vistos' | 'mas-vistas',
  rest: Omit<
    MostViewedPage,
    'key' | 'path' | 'live' | 'one' | 'many' | 'exit' | 'photo' | 'indexed' | 'navKey'
  > &
    Partial<Pick<MostViewedPage, 'one' | 'many' | 'exit' | 'photo' | 'indexed' | 'navKey'>>
): MostViewedPage => ({
  key,
  live,
  path: `${live}/${slug}`,
  one: 'aviso',
  many: 'avisos',
  exit: 'al aviso original',
  photo: 'cover',
  indexed: false,
  navKey: 'nav.mostViewed',
  ...rest,
})

export const MOST_VIEWED_PAGES = [
  page('autos', '/autos-usados-uruguay', 'mas-vistos', {
    icon: 'mdi-car',
    liveLabel: 'Todos los autos',
    crumb: 'Autos usados',
    title: 'Los autos usados más vistos en Uruguay',
    lead: 'Qué autos consulta la gente en el directorio, qué marcas y modelos se miran más y en qué precios.',
    description:
      'Los autos usados que más se miran en Uruguay esta semana y este mes: ranking de avisos, marcas, modelos y precios con más interés.',
    itemPath: under('/autos-usados-uruguay'),
    indexed: true,
  }),
  page('alquileres', '/alquileres-uruguay', 'mas-vistos', {
    icon: 'mdi-home-city-outline',
    liveLabel: 'Todos los alquileres',
    crumb: 'Alquileres',
    title: 'Los alquileres más vistos en Uruguay',
    lead: 'Qué casas y apartamentos consulta la gente, qué barrios se miran más y en qué precios.',
    description:
      'Los alquileres que más se miran en Uruguay esta semana y este mes: ranking de avisos, barrios, dormitorios y precios con más interés.',
    itemPath: under('/alquileres'),
    indexed: true,
  }),
  page('viviendas', '/venta-viviendas-uruguay', 'mas-vistas', {
    icon: 'mdi-home-outline',
    liveLabel: 'Todas las viviendas',
    crumb: 'Viviendas en venta',
    title: 'Las viviendas en venta más vistas en Uruguay',
    lead: 'Qué casas y apartamentos en venta consulta la gente, qué barrios se miran más y en qué precios.',
    description:
      'Las casas y los apartamentos en venta que más se miran en Uruguay: ranking de avisos, barrios y precios con más interés.',
    itemPath: under('/venta-viviendas-uruguay'),
    indexed: true,
  }),
  page('terrenos', '/terrenos-en-venta-uruguay', 'mas-vistos', {
    icon: 'mdi-terrain',
    liveLabel: 'Todos los terrenos',
    crumb: 'Terrenos en venta',
    title: 'Los terrenos en venta más vistos en Uruguay',
    lead: 'Qué terrenos, chacras y campos abre la gente, qué zonas se miran más y en qué precios.',
    description:
      'Los terrenos, las chacras y los campos en venta que más se miran en Uruguay: ranking de avisos, zonas y precios con más interés.',
    itemPath: under('/terrenos-en-venta-uruguay'),
  }),
  page('motos', '/motos-usadas-uruguay', 'mas-vistas', {
    icon: 'mdi-motorbike',
    liveLabel: 'Todas las motos',
    crumb: 'Motos usadas',
    title: 'Las motos usadas más vistas en Uruguay',
    lead: 'Qué motos consulta la gente en el directorio, qué marcas y cilindradas se miran más y en qué precios.',
    description:
      'Las motos usadas que más se miran en Uruguay esta semana y este mes: ranking de avisos, marcas, cilindradas y precios con más interés.',
    itemPath: under('/motos-usadas-uruguay/aviso'),
    indexed: true,
  }),
  page('computadoras', '/computadoras-usadas-uruguay', 'mas-vistas', {
    icon: 'mdi-laptop',
    liveLabel: 'Todas las computadoras',
    crumb: 'Computadoras usadas',
    title: 'Las computadoras usadas más vistas en Uruguay',
    lead: 'Qué notebooks, PC y piezas consulta la gente, qué líneas se miran más y en qué precios.',
    description:
      'Las notebooks y PC usadas que más se miran en Uruguay: ranking de avisos, líneas y precios con más interés.',
    itemPath: under('/computadoras-usadas-uruguay/aviso'),
    indexed: true,
  }),
  page('celulares', '/celulares-uruguay', 'mas-vistos', {
    icon: 'mdi-cellphone',
    photo: 'whole',
    liveLabel: 'Todos los celulares',
    crumb: 'Celulares',
    title: 'Los celulares más vistos en Uruguay',
    lead: 'Qué modelos mira la gente cuando busca precio, y qué marcas despiertan más interés.',
    description:
      'Los celulares que más se miran en Uruguay esta semana y este mes: ranking de modelos y marcas con más interés, con su precio de hoy.',
    one: 'modelo',
    many: 'modelos',
    exit: '',
    itemPath: under('/celulares-uruguay'),
    indexed: true,
  }),
  page('monopatines', '/monopatines-electricos-uruguay', 'mas-vistos', {
    icon: 'mdi-scooter-electric',
    photo: 'whole',
    liveLabel: 'Todos los monopatines',
    crumb: 'Monopatines eléctricos',
    title: 'Los monopatines eléctricos más vistos en Uruguay',
    lead: 'Qué modelos y avisos de monopatines consulta la gente, y qué marcas se miran más.',
    description:
      'Los monopatines eléctricos que más se miran en Uruguay: ranking de modelos, avisos y marcas con más interés.',
    itemPath: models('/monopatines-electricos-uruguay'),
    // Los dos comparten barra: cada uno dice cuál es.
    navKey: 'nav.mostViewedScooters',
  }),
  page('bicicletas', '/bicicletas-electricas-uruguay', 'mas-vistas', {
    icon: 'mdi-bicycle-electric',
    photo: 'whole',
    liveLabel: 'Todas las bicicletas',
    crumb: 'Bicicletas eléctricas',
    title: 'Las bicicletas eléctricas más vistas en Uruguay',
    lead: 'Qué modelos y avisos de bicicletas eléctricas consulta la gente, y qué marcas se miran más.',
    description:
      'Las bicicletas eléctricas que más se miran en Uruguay: ranking de modelos, avisos y marcas con más interés.',
    itemPath: models('/bicicletas-electricas-uruguay'),
    navKey: 'nav.mostViewedBikes',
  }),
  page('equipar', '/equipar-casa-uruguay/productos', 'mas-vistos', {
    icon: 'mdi-sofa-outline',
    liveLabel: 'Todos los productos',
    crumb: 'Equipar una casa',
    title: 'Los productos para la casa más vistos en Uruguay',
    lead: 'Qué heladeras, lavarropas, colchones y muebles consulta la gente, y qué se mira más.',
    description:
      'Las heladeras, los lavarropas, los colchones y los muebles que más se miran en Uruguay: ranking de avisos y categorías con más interés.',
    itemPath: none,
  }),
  page('cortadoras', '/cortadoras-de-cesped-uruguay', 'mas-vistas', {
    icon: 'mdi-mower',
    photo: 'whole',
    liveLabel: 'Todas las cortadoras',
    crumb: 'Cortadoras de césped',
    title: 'Las cortadoras de césped más vistas en Uruguay',
    lead: 'Qué cortadoras, tractores y robots consulta la gente, y qué marcas y motores se miran más.',
    description:
      'Las cortadoras de césped, los tractores y los robots que más se miran en Uruguay: ranking de avisos, marcas y motores con más interés.',
    itemPath: none,
  }),
  page('repuestos', '/repuestos-de-autos-uruguay', 'mas-vistos', {
    icon: 'mdi-car-cog',
    photo: 'whole',
    liveLabel: 'Todos los repuestos',
    crumb: 'Repuestos de autos',
    title: 'Los repuestos de autos más vistos en Uruguay',
    lead: 'Qué repuestos consulta la gente, para qué marcas y qué piezas se buscan más.',
    description:
      'Los repuestos de autos que más se miran en Uruguay: ranking de avisos, marcas y piezas con más interés.',
    itemPath: none,
  }),
  page('sillas', '/sillas-escritorio-uruguay', 'mas-vistas', {
    icon: 'mdi-seat-outline',
    photo: 'whole',
    liveLabel: 'Todas las sillas',
    crumb: 'Sillas de escritorio',
    title: 'Las sillas de escritorio más vistas en Uruguay',
    lead: 'Qué sillas mira la gente antes de comprar, con su precio de hoy.',
    description:
      'Las sillas de escritorio y gamer que más se miran en Uruguay: ranking de modelos con su precio de hoy.',
    one: 'silla',
    many: 'sillas',
    exit: '',
    itemPath: under('/sillas-escritorio-uruguay'),
  }),
  page('tiendas', '/tiendas-online-uruguay', 'mas-vistas', {
    icon: 'mdi-storefront-outline',
    liveLabel: 'Todas las tiendas',
    crumb: 'Tiendas online',
    title: 'Las tiendas online más consultadas en Uruguay',
    lead: 'De qué tiendas busca datos la gente antes de comprar.',
    description:
      'Las tiendas online de Uruguay que más se consultan antes de comprar: ranking de esta semana y de este mes, con la ficha de cada una.',
    one: 'tienda',
    many: 'tiendas',
    exit: '',
    itemPath: under('/tiendas-online-uruguay'),
  }),
  page('inmobiliarias', '/inmobiliarias-uruguay', 'mas-vistas', {
    icon: 'mdi-account-tie-outline',
    liveLabel: 'Todas las inmobiliarias',
    crumb: 'Inmobiliarias',
    title: 'Las inmobiliarias más consultadas en Uruguay',
    lead: 'Qué inmobiliarias mira la gente en el directorio, con cuántos avisos tiene cada una.',
    description:
      'Las inmobiliarias de Uruguay que más se consultan: ranking de esta semana y de este mes, con cuántos avisos publica cada una.',
    one: 'inmobiliaria',
    many: 'inmobiliarias',
    exit: 'a su página',
    itemPath: under('/inmobiliarias-uruguay'),
  }),
  page('emprendimientos', '/emprendimientos-de-instagram-uruguay', 'mas-vistos', {
    icon: 'mdi-instagram',
    photo: 'mark',
    liveLabel: 'Todos los emprendimientos',
    crumb: 'Emprendimientos',
    title: 'Los emprendimientos de Instagram más vistos en Uruguay',
    lead: 'Qué emprendimientos consulta la gente y qué rubros se miran más.',
    description:
      'Los emprendimientos uruguayos de Instagram que más se miran: ranking de cuentas y rubros con más interés.',
    one: 'emprendimiento',
    many: 'emprendimientos',
    exit: 'a su Instagram o su web',
    itemPath: under('/emprendimientos-de-instagram-uruguay/cuenta'),
  }),
  page('apps', '/apps-hechas-en-uruguay', 'mas-vistas', {
    icon: 'mdi-apps',
    photo: 'wide',
    liveLabel: 'Todas las apps',
    crumb: 'Apps hechas en Uruguay',
    title: 'Las apps y los juegos uruguayos más vistos',
    lead: 'Qué apps y juegos hechos en Uruguay consulta la gente, y de qué tipo.',
    description:
      'Las apps y los juegos hechos en Uruguay que más se miran: ranking de esta semana y de este mes, con la ficha de cada uno.',
    one: 'app o juego',
    many: 'apps y juegos',
    exit: 'a su web o a la tienda',
    itemPath: under('/apps-hechas-en-uruguay'),
  }),
  page('residenciales', '/residenciales-para-adultos-mayores-uruguay', 'mas-vistos', {
    icon: 'mdi-human-cane',
    liveLabel: 'Todos los residenciales',
    crumb: 'Residenciales',
    title: 'Los residenciales para adultos mayores más consultados',
    lead: 'Qué residenciales para adultos mayores consulta la gente y en qué departamentos de Uruguay.',
    description:
      'Los residenciales para adultos mayores que más se consultan en Uruguay: ranking de esta semana y de este mes, con la ficha de cada uno.',
    one: 'residencial',
    many: 'residenciales',
    exit: '',
    itemPath: under('/residenciales-para-adultos-mayores-uruguay/residencial'),
  }),
] as const satisfies readonly MostViewedPage[]

export type MostViewedKey = (typeof MOST_VIEWED_PAGES)[number]['key']

const BY_KEY: ReadonlyMap<string, MostViewedPage> = new Map(
  MOST_VIEWED_PAGES.map(item => [item.key, item])
)
export const isMostViewedKey = (key: unknown): key is MostViewedKey =>
  typeof key === 'string' && BY_KEY.has(key)
export function mostViewedPage(key: string): MostViewedPage {
  const found = BY_KEY.get(key)
  if (!found) throw new Error(`mostViewed: no hay página «${key}»`)
  return found
}

const BY_LIVE: ReadonlyMap<string, MostViewedPage> = new Map(
  MOST_VIEWED_PAGES.map(item => [item.live, item])
)
/** Lo más visto del directorio que está en `live`, si lo tiene. */
export const mostViewedOf = (live: string): MostViewedPage | undefined => BY_LIVE.get(live)

/** El nombre de cada lista de `useDirectoryReview` cuando no es el del ranking. */
const FEED_KEY: Readonly<Record<string, MostViewedKey>> = { ventas: 'viviendas' }
/** El ranking al que suma un aviso de una lista; null si no se cuenta (un auto 0 km). PURA. */
export function mostViewedFeed(feed: string, item: unknown): MostViewedKey | null {
  const key = FEED_KEY[feed] ?? feed
  if (!isMostViewedKey(key)) return null
  const isNewCar = key === 'autos' && (item as { condition?: unknown } | null)?.condition === 'new'
  return isNewCar ? null : key
}

// ── Lo que contesta la API ──────────────────────────────────────────────────
export interface MostViewedRow {
  id: string
  title: string
  image: string | null
  price: number | null
  currency: 'UYU' | 'USD' | null
  priceFrom?: boolean
  facts: string[]
  /** Adónde lleva: su ficha, o su sitio original si no tiene. */
  path: string | null
  url: string | null
  /** Ya no se ofrece: qué pasó con él y cuándo. Conserva su puesto y su ficha. */
  closed?: ClosedInfo
}
export interface MostViewedTop {
  id: string
  visits: number
  exits: number
  /** Las visitas de los días anteriores; null hasta que las dos ventanas se contaron igual. */
  before: number | null
}
export interface MostViewedSegmentRow {
  label: string
  /** El directorio con ese filtro puesto. */
  query: Record<string, string> | null
  visits: number
  visitsPct: number
  listedPct: number
}
export interface MostViewedPeriod {
  days: ViewPeriod
  visits: number
  items: number
  exits: number
  top: MostViewedTop[]
  segments: Array<{ dim: string; title: string; rows: MostViewedSegmentRow[] }>
}
export interface MostViewedResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  generatedAt: string | null
  /** El primer día con cifras, y el primero que contó el sitio (antes, Google Analytics). */
  since: string | null
  ownSince: string | null
  daily: Array<{ day: string; visits: number }>
  periods: MostViewedPeriod[]
  rows: MostViewedRow[]
}
export interface MostViewedHubItem {
  key: MostViewedKey
  visits: number
  items: number
  top: Array<MostViewedRow & { visits: number }>
}
export interface MostViewedHubResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  generatedAt: string | null
  ownSince: string | null
  items: MostViewedHubItem[]
}
/** El interés en un elemento: el bloque de su ficha y de su vista rápida. */
export interface ItemInterest {
  week: number
  month: number
  exits: number
  /** Las visitas de los últimos 30 días, hoy al final. */
  days: number[]
  /** Puesto entre los que tienen visitas en 30 días; null con muy pocas. */
  rank: number | null
  ranked: number | null
}

export const viewsNumber = (value: number): string => value.toLocaleString('es-UY')
/**
 * El tope del gráfico: la primera cifra redonda (5, 6, 8, 10, 15, 20, 30…) que no deja afuera a ningún día.
 * Nunca menos de cinco: una visita sola no llena el gráfico. PURA.
 */
export function visitsScale(visits: readonly number[]): number {
  const highest = Math.max(5, ...visits)
  const power = 10 ** Math.floor(Math.log10(highest))
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(step => step * power).find(step => step >= highest)!
}
export const visitsLabel = (count: number): string =>
  `${viewsNumber(count)} ${count === 1 ? 'visita' : 'visitas'}`

export function rowPrice(row: Pick<MostViewedRow, 'price' | 'currency' | 'priceFrom'>): string {
  if (row.price === null || !row.currency) return ''
  const amount = `${row.currency === 'USD' ? 'US$' : '$'} ${viewsNumber(Math.round(row.price))}`
  return row.priceFrom ? `Desde ${amount}` : amount
}

/** «4 más que antes»; vacío si no hay con qué comparar o quedó igual. PURA. */
export function changeLabel(visits: number, before: number | null): string {
  if (before === null || visits === before) return ''
  const count = Math.abs(visits - before)
  return `${viewsNumber(count)} ${visits > before ? 'más' : 'menos'} que antes`
}

/** Con menos visitas que esto el puesto es azar: una sola persona lo cambia. */
export const RANK_MIN_VISITS = 3

/** El puesto de un elemento con `visits` en 30 días. `scale`: [visitas, cuántos], de más a menos. PURA. */
export function rankOf(
  visits: number,
  scale: ReadonlyArray<readonly [number, number]>
): Pick<ItemInterest, 'rank' | 'ranked'> {
  const ranked = scale.reduce((sum, [, items]) => sum + items, 0)
  if (visits < RANK_MIN_VISITS || !ranked) return { rank: null, ranked: null }
  const above = scale.reduce((sum, [value, items]) => (value > visits ? sum + items : sum), 0)
  return { rank: above + 1, ranked: Math.max(ranked, above + 1) }
}

/**
 * Cuánto más se mira algo de lo que pesa en la oferta: el 18 % de las visitas con el 6 % de los avisos
 * es 3 veces. Cerca de 1 no se dice nada: es ruido. PURA.
 */
export function interestRatio(row: Pick<MostViewedSegmentRow, 'visitsPct' | 'listedPct'>): string {
  if (row.listedPct <= 0) return ''
  const ratio = row.visitsPct / row.listedPct
  if (ratio >= 1.3)
    return `${ratio.toLocaleString('es-UY', { maximumFractionDigits: 1 })} veces más interés que oferta`
  if (ratio <= 0.7) return 'Menos interés que oferta'
  return ''
}

/** Si la lista alcanza para ofrecerla a un buscador. PURA. */
export const mostViewedSolid = (
  target: Pick<MostViewedPage, 'indexed'>,
  response: Pick<MostViewedResponse, 'status' | 'periods'> | null | undefined
): boolean =>
  target.indexed &&
  response?.status === 'ok' &&
  (response.periods.find(period => period.days === DEFAULT_VIEW_PERIOD)?.top.length ?? 0) >= 10

/** Una fecha 'YYYY-MM-DD' como «26 de diciembre». */
export function viewsDay(day: string, locale = 'es-UY'): string {
  const date = new Date(`${day}T12:00:00Z`)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' })
}

const INTEREST_DAYS = 30
/**
 * Las visitas de 30 días con su fecha, hoy al final. Sin `now` (el servidor, cuyo HTML se guarda) van
 * sin fecha; sin `values`, en cero: el gráfico ocupa su lugar desde el principio. PURA.
 */
export function interestDays(
  values: readonly number[],
  now: string | null
): Array<{ day: string; visits: number }> {
  const today = now
    ? new Date(now).toLocaleDateString('en-CA', { timeZone: 'America/Montevideo' })
    : null
  return Array.from({ length: INTEREST_DAYS }, (_, index) => {
    const back = INTEREST_DAYS - 1 - index
    const day = today
      ? new Date(Date.parse(`${today}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10)
      : `-${back}`
    return { day, visits: values[index] ?? 0 }
  })
}
