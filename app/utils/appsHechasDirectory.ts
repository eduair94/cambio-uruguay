// Las dos listas que salen de `hechasenuyapps`: /apps-hechas-en-uruguay (`apps`: todo menos los
// juegos) y /juegos-hechos-en-uruguay (`juegos`). Con más de cien fichas ya no se manda la colección
// entera a cada visita: la API busca, filtra, ordena y corta la página, y además manda un resumen de
// la lista completa (`summary`) para lo que la página dice de ella: el conteo, las preguntas, los
// estudios y el índice de la A a la Z que enlaza todas las fichas.
//
// Módulo puro (sin Vue ni Nuxt): lo usan la API, las páginas y vitest.
import { foldSearchText } from './bankosSearch'
import type { FaqItem } from './faqAnswers'
import { multiFilterLabel, multiFilterList, multiFilterOf } from './multiFilter'
import { directoryPage, directoryPageCount, pageWithinResults } from './pageWithinResults'
import {
  HECHAS_EN_UY_CATEGORIES,
  HECHAS_EN_UY_GENRES,
  HECHAS_EN_UY_PLATFORM_LABELS,
  JUEGOS_HECHOS_EN_UY_PATH,
  type HechaEnUy,
  type HechaEnUyPlatform,
  type HechaEnUyPriceKind,
  type HechaEnUyPublic,
  type HechaEnUyShot,
  type HechaEnUySteamInfo,
  hechasEnUyShortName,
  hechasEnUyStudio,
  hechasEnUyVerifiedAt,
} from './appsHechasEnUruguay'

export type AppsHechasScope = 'apps' | 'juegos'

export const APPS_HECHAS_PER_PAGE = 24

/** Los filtros, tal como viajan en la URL. Los de lista llevan varios valores separados por coma. */
export interface AppsHechasQuery {
  q: string
  /** Categoría en apps, género en juegos. */
  tema: string
  plataforma: string
  precio: string
  /** Sólo en juegos: si ya salió. */
  estado: string
  orden: string
  pagina: number
}
export type AppsHechasFilterKey = 'tema' | 'plataforma' | 'precio' | 'estado'
export type AppsHechasFilters = Pick<AppsHechasQuery, AppsHechasFilterKey>

export const APPS_HECHAS_PRICES = [
  { id: 'gratis', label: 'Gratis' },
  { id: 'parte-paga', label: 'Gratis, con parte paga' },
  { id: 'pago', label: 'De pago' },
] as const

export const APPS_HECHAS_STATES = [
  { id: 'disponible', label: 'Ya salió' },
  { id: 'acceso-anticipado', label: 'Acceso anticipado' },
  { id: 'proximamente', label: 'Próximamente' },
] as const

interface Option {
  readonly id: string
  readonly label: string
}

const platformOptions = (ids: readonly HechaEnUyPlatform[]): Option[] =>
  ids.map(id => ({ id, label: HECHAS_EN_UY_PLATFORM_LABELS[id] }))

/** Los filtros de cada lista, con sus opciones en orden. Una sin fichas no se ofrece. */
export const APPS_HECHAS_FILTERS: Readonly<
  Record<
    AppsHechasScope,
    readonly { key: AppsHechasFilterKey; label: string; options: readonly Option[] }[]
  >
> = Object.freeze({
  apps: [
    {
      key: 'tema',
      label: 'Para qué',
      options: HECHAS_EN_UY_CATEGORIES.filter(category => category.id !== 'juegos'),
    },
    {
      key: 'plataforma',
      label: 'Dónde se usa',
      options: platformOptions(['web', 'android', 'ios', 'windows', 'mac', 'api', 'biblioteca']),
    },
    { key: 'precio', label: 'Precio', options: APPS_HECHAS_PRICES },
  ],
  juegos: [
    { key: 'tema', label: 'Género', options: HECHAS_EN_UY_GENRES },
    {
      key: 'plataforma',
      label: 'Dónde se juega',
      options: platformOptions(['web', 'android', 'ios', 'windows', 'mac', 'linux', 'consola']),
    },
    { key: 'precio', label: 'Precio', options: APPS_HECHAS_PRICES },
    { key: 'estado', label: 'Lanzamiento', options: APPS_HECHAS_STATES },
  ],
})

interface SortItem {
  value: string
  title: string
  short: string
}

/** El primero de cada lista es el orden por defecto y no viaja en la URL. */
export const APPS_HECHAS_SORTS: Readonly<Record<AppsHechasScope, readonly SortItem[]>> =
  Object.freeze({
    apps: [
      { value: 'tema', title: 'Por tema', short: 'Por tema' },
      { value: 'recientes', title: 'Sumadas hace poco', short: 'Recientes' },
      { value: 'nombre', title: 'De la A a la Z', short: 'A a Z' },
    ],
    juegos: [
      { value: 'destacados', title: 'Destacados de cada estudio', short: 'Destacados' },
      { value: 'resenas', title: 'Con más reseñas en Steam', short: 'Más reseñas' },
      { value: 'lanzamiento', title: 'Salidos hace poco', short: 'Más nuevos' },
      { value: 'nombre', title: 'De la A a la Z', short: 'A a Z' },
    ],
  })

export function appsHechasScope(value: unknown): AppsHechasScope {
  return value === 'juegos' ? 'juegos' : 'apps'
}

export function appsHechasNormalizeQuery(
  scope: AppsHechasScope,
  raw: Readonly<Record<string, unknown>>
): AppsHechasQuery {
  const query: AppsHechasQuery = {
    q: typeof raw.q === 'string' ? raw.q.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    tema: '',
    plataforma: '',
    precio: '',
    estado: '',
    orden:
      APPS_HECHAS_SORTS[scope].find(sort => sort.value === raw.orden)?.value ??
      APPS_HECHAS_SORTS[scope][0]!.value,
    pagina: directoryPage(raw.pagina),
  }
  for (const { key, options } of APPS_HECHAS_FILTERS[scope]) {
    query[key] = multiFilterOf(
      raw[key],
      options.map(option => option.id)
    )
  }
  return query
}

/** Lo que va en la URL: sin lo vacío ni lo que ya es el valor por defecto. */
export function appsHechasQueryParams(
  scope: AppsHechasScope,
  query: AppsHechasQuery
): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.q) params.q = query.q
  for (const { key } of APPS_HECHAS_FILTERS[scope]) if (query[key]) params[key] = query[key]
  if (query.orden !== APPS_HECHAS_SORTS[scope][0]!.value) params.orden = query.orden
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

export interface AppsHechasChip {
  key: string
  label: string
  keys: (keyof AppsHechasQuery)[]
}

export function appsHechasChips(scope: AppsHechasScope, query: AppsHechasQuery): AppsHechasChip[] {
  const chips: AppsHechasChip[] = query.q ? [{ key: 'q', label: `«${query.q}»`, keys: ['q'] }] : []
  for (const { key, options } of APPS_HECHAS_FILTERS[scope]) {
    if (!query[key]) continue
    const label = multiFilterLabel(
      query[key],
      id => options.find(option => option.id === id)?.label ?? id
    )
    chips.push({ key, label, keys: [key] })
  }
  return chips
}

/** La misma búsqueda sin esos filtros, desde la primera página. */
export function appsHechasQueryWithout(
  query: AppsHechasQuery,
  keys: readonly (keyof AppsHechasQuery)[]
): AppsHechasQuery {
  const next = { ...query, pagina: 1 }
  for (const key of keys) if (key !== 'pagina') next[key] = ''
  return next
}

/** Lo que lleva una tarjeta: ni los pasos ni las fuentes, que son de la ficha. */
export type AppsHechasCard = Pick<
  HechaEnUy,
  | 'id'
  | 'name'
  | 'what'
  | 'category'
  | 'genre'
  | 'platforms'
  | 'url'
  | 'urlLabel'
  | 'docs'
  | 'android'
  | 'ios'
  | 'steam'
> & {
  studio: string | null
  priceKind: HechaEnUyPriceKind | null
  image: Pick<HechaEnUyShot, 'src' | 'w' | 'h'> | null
  steamInfo: Pick<HechaEnUySteamInfo, 'state' | 'listPriceUyu' | 'reviews'> | null
}

/** La portada horizontal de Steam (`header.jpg`) mide siempre 460 × 215. */
export const STEAM_COVER_SIZE = Object.freeze({ w: 460, h: 215 })

function cardImage(app: HechaEnUyPublic): AppsHechasCard['image'] {
  if (app.steamInfo?.coverUrl) return { src: app.steamInfo.coverUrl, ...STEAM_COVER_SIZE }
  const shot = app.shots.find(item => item.kind === 'desktop')
  return shot ? { src: shot.src, w: shot.w, h: shot.h } : null
}

export function toAppsHechasCard(app: HechaEnUyPublic): AppsHechasCard {
  return {
    id: app.id,
    name: app.name,
    what: app.what,
    category: app.category,
    genre: app.genre,
    platforms: app.platforms,
    url: app.url,
    urlLabel: app.urlLabel,
    docs: app.docs,
    android: app.android,
    ios: app.ios,
    steam: app.steam,
    studio: hechasEnUyStudio(app),
    priceKind: app.priceKind,
    image: cardImage(app),
    steamInfo: app.steamInfo
      ? {
          state: app.steamInfo.state,
          listPriceUyu: app.steamInfo.listPriceUyu,
          reviews: app.steamInfo.reviews,
        }
      : null,
  }
}

type NameAndTagline = Pick<HechaEnUy, 'id' | 'name' | 'tagline'>

/** Lo que la página dice de la lista entera, sin importar los filtros puestos. */
export interface AppsHechasSummary {
  total: number
  /** Cuántos juegos hay, también desde la lista de apps, que enlaza a su página. */
  games: number
  withStore: number
  verifiedAt: string
  /** Por categoría o género, en orden, con las primeras de cada uno. */
  groups: { id: string; total: number; sample: NameAndTagline[] }[]
  prices: { gratis: number; partePaga: number; pago: number; sinPrecio: number }
  /** Los que todavía no salieron: no entran en `prices`. */
  upcoming: number
  studios: { name: string; total: number }[]
  /** El juego con más reseñas en Steam. */
  mostReviewed:
    | (Pick<HechaEnUy, 'id' | 'name'> & {
        studio: string | null
        reviews: NonNullable<HechaEnUySteamInfo['reviews']>
      })
    | null
  /** Todas, de la A a la Z: el índice que enlaza cada ficha desde el HTML del servidor. */
  index: Pick<HechaEnUy, 'id' | 'name'>[]
}

export interface AppsHechasResponse {
  items: AppsHechasCard[]
  /** Cuántas cumplen los filtros. */
  matched: number
  page: number
  perPage: number
  facets: Record<AppsHechasFilterKey, Record<string, number>>
  summary: AppsHechasSummary
  unavailable: boolean
}

const byName = (a: Pick<HechaEnUy, 'name'>, b: Pick<HechaEnUy, 'name'>) =>
  a.name.localeCompare(b.name, 'es')

const inScope = (scope: AppsHechasScope) => (app: HechaEnUyPublic) =>
  (app.category === 'juegos') === (scope === 'juegos')

const reviewsOf = (app: HechaEnUyPublic): number => app.steamInfo?.reviews?.count ?? 0

const isUpcoming = (app: HechaEnUyPublic): boolean => app.steamInfo?.state === 'proximamente'

function priceIdOf(app: HechaEnUyPublic): string | null {
  if (isUpcoming(app)) return null
  if (app.priceKind === 'gratis' || app.priceKind === 'codigo-abierto') return 'gratis'
  if (app.priceKind === 'freemium') return 'parte-paga'
  return app.priceKind
}

/** Los valores de una ficha en cada filtro. */
function valuesOf(app: HechaEnUyPublic, key: AppsHechasFilterKey): readonly string[] {
  if (key === 'tema') return [app.genre ?? app.category]
  if (key === 'plataforma') return app.platforms
  // Un juego que no está en Steam ya se puede jugar: su ficha se abrió ese día.
  if (key === 'estado') return [app.steamInfo?.state ?? 'disponible']
  const price = priceIdOf(app)
  return price ? [price] : []
}

function matchesText(app: HechaEnUyPublic, words: readonly string[]): boolean {
  if (!words.length) return true
  const text = foldSearchText(
    [app.name, app.what, app.tagline, app.publisher ?? '', ...app.features].join(' ')
  )
  return words.every(word => text.includes(word))
}

/**
 * Los destacados reparten la primera página entre estudios: el juego más reseñado de cada uno, después
 * el segundo de cada uno. Ordenados sólo por reseñas, los siete primeros eran del mismo estudio.
 */
function featuredRank(apps: readonly HechaEnUyPublic[]): Map<string, number> {
  const seen = new Map<string, number>()
  const rank = new Map<string, number>()
  for (const app of [...apps].sort((a, b) => reviewsOf(b) - reviewsOf(a) || byName(a, b))) {
    const studio = hechasEnUyStudio(app) ?? app.id
    const position = seen.get(studio) ?? 0
    rank.set(app.id, position)
    seen.set(studio, position + 1)
  }
  return rank
}

function sortApps(apps: readonly HechaEnUyPublic[], orden: string): HechaEnUyPublic[] {
  const sorted = [...apps].sort(byName)
  if (orden === 'tema') {
    const order = HECHAS_EN_UY_CATEGORIES.map(category => category.id)
    return sorted.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))
  }
  if (orden === 'recientes') return sorted.sort((a, b) => b.listedAt.localeCompare(a.listedAt))
  if (orden === 'resenas') return sorted.sort((a, b) => reviewsOf(b) - reviewsOf(a))
  if (orden === 'lanzamiento') {
    // Uno sin fecha, o que todavía no salió, no es «salido hace poco»: va al final.
    const released = (app: HechaEnUyPublic) =>
      isUpcoming(app) ? '' : (app.steamInfo?.releaseDate ?? '')
    return sorted.sort((a, b) => released(b).localeCompare(released(a)))
  }
  if (orden === 'destacados') {
    const rank = featuredRank(apps)
    return sorted.sort((a, b) => rank.get(a.id)! - rank.get(b.id)! || reviewsOf(b) - reviewsOf(a))
  }
  return sorted
}

/** Cuántas nombra cada grupo en las preguntas: con toda la lista el texto no se podía leer. */
const SAMPLE_PER_GROUP = 3

export function appsHechasSummary(
  all: readonly HechaEnUyPublic[],
  scope: AppsHechasScope
): AppsHechasSummary {
  const apps = all.filter(inScope(scope))
  const topics = APPS_HECHAS_FILTERS[scope][0]!.options
  const featured = sortApps(apps, APPS_HECHAS_SORTS[scope][0]!.value)
  const countPrice = (id: string | null) =>
    apps.filter(app => !isUpcoming(app) && priceIdOf(app) === id).length
  const studios = new Map<string, number>()
  for (const app of apps) {
    const studio = hechasEnUyStudio(app)
    if (studio) studios.set(studio, (studios.get(studio) ?? 0) + 1)
  }
  const top = sortApps(apps, 'resenas')[0]
  return {
    total: apps.length,
    games: all.filter(inScope('juegos')).length,
    withStore: apps.filter(app => app.android || app.ios || app.steam).length,
    verifiedAt: hechasEnUyVerifiedAt(apps),
    groups: topics
      .map(topic => {
        const inGroup = featured.filter(app => valuesOf(app, 'tema').includes(topic.id))
        return {
          id: topic.id,
          total: inGroup.length,
          sample: inGroup
            .slice(0, SAMPLE_PER_GROUP)
            .map(({ id, name, tagline }) => ({ id, name, tagline })),
        }
      })
      .filter(group => group.total > 0),
    prices: {
      gratis: countPrice('gratis'),
      partePaga: countPrice('parte-paga'),
      pago: countPrice('pago'),
      sinPrecio: countPrice(null),
    },
    upcoming: apps.filter(isUpcoming).length,
    studios: [...studios]
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total || byName(a, b)),
    mostReviewed: top?.steamInfo?.reviews
      ? {
          id: top.id,
          name: top.name,
          studio: hechasEnUyStudio(top),
          reviews: top.steamInfo.reviews,
        }
      : null,
    index: [...apps].sort(byName).map(({ id, name }) => ({ id, name })),
  }
}

/** La página pedida de la búsqueda, con los conteos de cada filtro y el resumen de la lista. */
export function appsHechasList(
  all: readonly HechaEnUyPublic[],
  scope: AppsHechasScope,
  query: AppsHechasQuery,
  unavailable = false
): AppsHechasResponse {
  const words = foldSearchText(query.q).split(' ').filter(Boolean)
  const filters = APPS_HECHAS_FILTERS[scope]
  const candidates = all.filter(app => inScope(scope)(app) && matchesText(app, words))
  const passes = (app: HechaEnUyPublic, except?: AppsHechasFilterKey) =>
    filters.every(({ key }) => {
      const wanted = multiFilterList(query[key])
      return key === except || !wanted.length || valuesOf(app, key).some(v => wanted.includes(v))
    })

  const facets: AppsHechasResponse['facets'] = { tema: {}, plataforma: {}, precio: {}, estado: {} }
  for (const { key } of filters) {
    // Con los DEMÁS filtros puestos: así cada opción dice cuántas mostraría al elegirla.
    for (const app of candidates.filter(item => passes(item, key)))
      for (const value of valuesOf(app, key)) facets[key][value] = (facets[key][value] ?? 0) + 1
  }

  const matched = sortApps(
    candidates.filter(app => passes(app)),
    query.orden
  )
  const page = pageWithinResults(query.pagina, matched.length, APPS_HECHAS_PER_PAGE)
  return {
    items: matched
      .slice((page - 1) * APPS_HECHAS_PER_PAGE, page * APPS_HECHAS_PER_PAGE)
      .map(toAppsHechasCard),
    matched: matched.length,
    page,
    perPage: APPS_HECHAS_PER_PAGE,
    facets,
    summary: appsHechasSummary(all, scope),
    unavailable,
  }
}

export function appsHechasPageCount(
  response: Pick<AppsHechasResponse, 'matched' | 'perPage'>
): number {
  return directoryPageCount(response.matched, response.perPage)
}

/** Las opciones de un filtro que hoy muestran algo, más las elegidas aunque hoy den cero. */
export function appsHechasFilterItems(
  options: readonly Option[],
  counts: Readonly<Record<string, number>>,
  chosen: string
): { title: string; value: string; label: string }[] {
  const picked = multiFilterList(chosen)
  return options
    .filter(option => counts[option.id] || picked.includes(option.id))
    .map(({ id, label }) => ({ value: id, label, title: `${label} (${counts[id] ?? 0})` }))
}

/** «a; b; y c» (las partes llevan comas adentro, así que se separan con punto y coma). */
function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join('; ')}; y ${parts[parts.length - 1]}`
}

/** «Por tema: Uno, que hace esto; Dos, que hace aquello; y 4 más.» */
function groupsAnswer(summary: AppsHechasSummary, scope: AppsHechasScope): string {
  const topics = APPS_HECHAS_FILTERS[scope][0]!.options
  return summary.groups
    .map(({ id, total, sample }) => {
      const named = sample.map(item => `${hechasEnUyShortName(item)}, ${item.tagline}`)
      const more = total - named.length
      const label = topics.find(topic => topic.id === id)?.label ?? id
      return `${label}: ${joinParts(more > 0 ? [...named, `${more} más`] : named)}.`
    })
    .join(' ')
}

/** Un conteo y no la lista de precios: el de cada una va en su ficha, con las palabras del proyecto. */
function pricesAnswer({ prices, upcoming }: AppsHechasSummary): string {
  return joinParts(
    [
      { n: prices.gratis, one: 'es gratis', many: 'son gratis' },
      { n: prices.partePaga, one: 'tiene una parte paga', many: 'tienen una parte paga' },
      { n: prices.pago, one: 'es de pago', many: 'son de pago' },
      { n: prices.sinPrecio, one: 'no publica un precio', many: 'no publican un precio' },
      { n: upcoming, one: 'todavía no salió', many: 'todavía no salieron' },
    ]
      .filter(part => part.n > 0)
      .map(part => `${part.n} ${part.n === 1 ? part.one : part.many}`)
  )
}

/** Preguntas frecuentes de /apps-hechas-en-uruguay, en texto plano (FaqSection emite el FAQPage). */
export function appsHechasFaq(summary: AppsHechasSummary): FaqItem[] {
  return [
    {
      id: 'que-apps',
      question: '¿Qué apps hechas en Uruguay hay en esta lista?',
      answer: groupsAnswer(summary, 'apps'),
    },
    {
      id: 'sumar-mi-app',
      question: '¿Cómo sumo mi app a la lista?',
      answer:
        'Mandanos el nombre, el enlace a su web o a su ficha de tienda y qué hace en una frase, desde el formulario de esta misma página. La revisamos en su propia web y, si encaja, la sumamos con lo que dice ella. No se cobra nada por aparecer.',
    },
    {
      id: 'por-que-no-apps-utiles',
      question: '¿Por qué estas apps no están en Apps útiles?',
      answer:
        'Ese directorio sólo lleva apps de Google Play o del App Store de Uruguay que publica quien presta el servicio, como la del BPS o la de UTE, y alguna no oficial sólo si la usa muchísima gente. Las de esta lista son proyectos independientes, que no hablan en nombre de ningún organismo, y muchas funcionan sólo en la web.',
      link: { label: 'Apps útiles en Uruguay', to: '/apps-utiles-uruguay' },
    },
    {
      id: 'son-gratis',
      question: '¿Son gratis?',
      answer: `Depende de cada una. De las ${summary.total} de la lista: ${pricesAnswer(summary)}. El precio, con lo que dice el propio proyecto, va en cada ficha.`,
    },
    {
      id: 'y-los-juegos',
      question: '¿Y los juegos hechos en Uruguay?',
      answer: `Tienen su propia página, con ${summary.games} juegos de estudios y desarrolladores de acá, filtros por género y plataforma y el precio de cada uno.`,
      link: { label: 'Juegos hechos por uruguayos', to: JUEGOS_HECHOS_EN_UY_PATH },
    },
    {
      id: 'quien-elige',
      question: '¿Quién elige qué entra?',
      answer:
        'Es una lista editorial de Cambio Uruguay. Empezó con lo que la gente compartió en un hilo de r/CharruaDevs, suma lo que llega por el formulario de esta página o se presenta en otras comunidades uruguayas de Reddit, y cada proyecto se revisa a mano en su propia web o ficha de tienda. Nadie paga por aparecer y los enlaces no son de afiliados.',
    },
  ]
}

/** Preguntas frecuentes de /juegos-hechos-en-uruguay. Las cifras salen de la lista de hoy. */
export function juegosHechosFaq(summary: AppsHechasSummary): FaqItem[] {
  const top = summary.mostReviewed
  const listed = new Set(summary.index.map(app => app.id))
  return [
    ...(top
      ? [
          {
            id: 'mas-conocido',
            question: '¿Cuál es el videojuego uruguayo más conocido?',
            answer: `De los de esta lista, el que tiene más reseñas en Steam es ${top.name}${top.studio ? `, de ${top.studio}` : ''}: ${top.reviews.count.toLocaleString('es-UY')}, el ${top.reviews.percentPositive} % positivas.`,
          },
        ]
      : []),
    {
      id: 'que-juegos',
      question: '¿Qué juegos hechos en Uruguay hay?',
      answer: groupsAnswer(summary, 'juegos'),
    },
    // Nombra dos fichas, así que se calla si alguna deja de estar en la lista.
    ...(listed.has('retruco') && listed.has('truqui')
      ? [
          {
            id: 'truco-uruguayo',
            question: '¿Hay juegos para jugar al truco uruguayo?',
            answer:
              'Sí. Retruco! es truco uruguayo con muestra, contra la computadora o en línea, en Android, Windows y Linux. Truqui es un curso para aprender a jugarlo desde cero, en iPhone y en la web.',
            link: { label: 'Ver los de truco', to: `${JUEGOS_HECHOS_EN_UY_PATH}?q=truco` },
          },
        ]
      : []),
    {
      id: 'son-gratis',
      question: '¿Cuáles son gratis?',
      answer: `De los ${summary.total} de la lista: ${pricesAnswer(summary)}. El precio en pesos es el de lista en Steam para Uruguay, sin rebajas.`,
      link: { label: 'Ver los juegos gratis', to: `${JUEGOS_HECHOS_EN_UY_PATH}?precio=gratis` },
    },
    {
      id: 'sumar-mi-juego',
      question: '¿Cómo sumo mi juego?',
      answer:
        'Mandanos el nombre y el enlace a su web o a su ficha de tienda desde el formulario de esta página. Lo revisamos ahí y, si lo hace alguien de Uruguay, lo sumamos. No se cobra nada por aparecer.',
    },
  ]
}
