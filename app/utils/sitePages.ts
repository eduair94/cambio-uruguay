// Las páginas de cada tema del menú, ordenadas por cuánta atención reciben: /paginas/<tema> y el
// índice /paginas. Es el destino de «Ver las N páginas» del menú «Más», del cajón del teléfono y
// del pie (hasta 2026-12-09 caía en la lista plana de /mapa-del-sitio).
//
// PURE module (no Vue/Nuxt runtime, relative imports only): the pages, the API route, the menus
// and the tests share one definition of the slugs, the attention level and the filters.
//
// LA ATENCIÓN: el puesto de la página entre todas las del sitio, del documento público
// `sitetoppages` (`pageOrder`, job `currency-site-analytics`; visitas desde Uruguay, 28 días). Sólo
// el ORDEN llega acá, como el de las guías (`guideIndex.ts`): ninguna cifra de visitas por página.
import { GUIDE_ORDER_MAX_AGE_DAYS } from './guideIndex'
import { NAV_SECTIONS, fold, type NavClusterId, type NavSection } from './siteNav'

export const SITE_PAGES_PATH = '/paginas'
/** Longest search the pages accept (same bound as the guides index). */
export const SITE_PAGES_SEARCH_MAX = 60
/** How many pages the podium shows (the most visited of what the filters leave). */
export const SITE_PAGES_PODIUM = 3

/**
 * One Spanish slug per topic of `NAV_SECTIONS`. The menu speaks section ids; the URL speaks the
 * reader's words. `sitePages.test.ts` fails if a topic is added without one.
 */
export const SECTION_SLUGS: Readonly<Record<string, string>> = Object.freeze({
  market: 'mercado',
  houses: 'casas-de-cambio',
  banking: 'bancos-y-tarjetas',
  credit: 'credito-y-deudas',
  invest: 'inversion-e-impuestos',
  housing: 'vivienda',
  cars: 'autos-y-transporte',
  work: 'trabajo-y-sueldo',
  consumer: 'precios-y-productos',
  imports: 'compras-del-exterior',
  claims: 'servicios-y-reclamos',
  paperwork: 'tramites-y-documentos',
  tools: 'herramientas',
  learn: 'guias-y-aprendizaje',
  news: 'actualidad-y-economia',
  connect: 'datos-y-conexiones',
  site: 'sitio',
})

/** The page of a topic, pre-`localePath()`. An unknown id gets the index. */
export function sitePagesPath(sectionId: string): string {
  const slug = SECTION_SLUGS[sectionId]
  return slug ? `${SITE_PAGES_PATH}/${slug}` : SITE_PAGES_PATH
}

export function sectionBySlug(slug: string): NavSection | undefined {
  return NAV_SECTIONS.find(section => SECTION_SLUGS[section.id] === slug)
}

// --- What the API sends. ---

/** A page of a topic, as `/api/site-pages` sends it (the title is resolved by the page's `t()`). */
export interface SitePageRow {
  to: string
  labelKey: string
  icon: string
  section: string
  keywords: readonly string[]
  /** The page's own meta description (`utils/pageBlurbs.generated.ts`), or `''`. */
  blurb: string
}

export interface SitePagesTopic {
  id: string
  slug: string
  titleKey: string
  blurbKey: string
  icon: string
  cluster: NavClusterId
  count: number
}

export interface SitePagesData {
  rows: SitePageRow[]
  topics: SitePagesTopic[]
  /**
   * Rank of each listed page among EVERY public page of the site (the rank of
   * `/paginas-mas-visitadas`). Empty = no usable order (the page sorts A–Z and says so).
   */
  ranks: Record<string, number>
  /** Paths of the site's "rising" list (`/paginas-mas-visitadas`). */
  rising: string[]
  /** When the order was measured, or `null` without one. */
  asOf: string | null
}

export const EMPTY_SITE_PAGES: SitePagesData = Object.freeze({
  rows: [],
  topics: [],
  ranks: {},
  rising: [],
  asOf: null,
}) as SitePagesData

export interface SitePagesOrder {
  asOf: string | null
  order: string[]
  rising: string[]
}

export const NO_PAGE_ORDER: SitePagesOrder = Object.freeze({
  asOf: null,
  order: [],
  rising: [],
}) as SitePagesOrder

const pathsOf = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .map(item => (typeof item === 'string' ? item : (item as { path?: unknown })?.path))
            .filter((p): p is string => typeof p === 'string' && /^\/[^\s?#]*$/.test(p))
        ),
      ]
    : []

/**
 * Turns the stored `sitetoppages` document into the order the pages may use. `pageOrder` (since
 * 2026-12-09) reaches 600 pages; a document written before it falls back to the 100 of `pages`,
 * which is the same order cut shorter. Missing, malformed or stale input ends in
 * {@link NO_PAGE_ORDER}: absence is never a ranking.
 */
export function pageReadOrder(doc: unknown, nowMs: number): SitePagesOrder {
  if (!doc || typeof doc !== 'object') return NO_PAGE_ORDER
  const { asOf, pageOrder, pages, rising } = doc as Record<string, unknown>
  if (typeof asOf !== 'string') return NO_PAGE_ORDER
  const at = Date.parse(asOf)
  if (!Number.isFinite(at) || nowMs - at > GUIDE_ORDER_MAX_AGE_DAYS * 86_400_000) {
    return NO_PAGE_ORDER
  }
  const fromField = pathsOf(pageOrder)
  const order = fromField.length ? fromField : pathsOf(pages)
  return order.length ? { asOf, order, rising: pathsOf(rising) } : NO_PAGE_ORDER
}

// --- Attention. ---

/** 0 = not measured, 5 = among the ten most visited pages of the site. */
export type AttentionLevel = 0 | 1 | 2 | 3 | 4 | 5

/** Upper site rank of each level, from the top. A ranked page past the last one is level 1. */
const LEVEL_CUTS: ReadonlyArray<readonly [number, AttentionLevel]> = [
  [10, 5],
  [30, 4],
  [100, 3],
  [300, 2],
]

export function attentionLevel(siteRank: number | null): AttentionLevel {
  if (!siteRank || siteRank < 1) return 0
  for (const [cut, level] of LEVEL_CUTS) if (siteRank <= cut) return level
  return 1
}

/** What each level says, short (on the card) and long (its accessible name). */
export const ATTENTION_TEXT: Readonly<Record<AttentionLevel, { short: string; long: string }>> =
  Object.freeze({
    5: { short: 'Top 10 del sitio', long: 'Entre las 10 páginas más visitadas del sitio' },
    4: { short: 'Top 30 del sitio', long: 'Entre las 30 páginas más visitadas del sitio' },
    3: { short: 'Top 100 del sitio', long: 'Entre las 100 páginas más visitadas del sitio' },
    2: { short: 'Top 300 del sitio', long: 'Entre las 300 páginas más visitadas del sitio' },
    1: { short: 'Pocas visitas', long: 'Recibe pocas visitas' },
    0: { short: 'Sin dato de visitas', long: 'Todavía no hay dato de visitas de esta página' },
  })

// --- The rows a page shows, and the filters. ---

/** A row with its title resolved and its attention attached. */
export interface SitePageView extends SitePageRow {
  title: string
  /** Rank among every public page of the site, or `null` when it was not measured. */
  siteRank: number | null
  level: AttentionLevel
  rising: boolean
  /** Folded title + blurb + keywords, for the search. */
  hay: string
}

export function sitePageViews(
  rows: readonly SitePageRow[],
  read: Pick<SitePagesData, 'ranks' | 'rising'>,
  title: (row: SitePageRow) => string
): SitePageView[] {
  const rising = new Set(read.rising)
  return rows.map(row => {
    const rank = read.ranks[row.to]
    const siteRank = typeof rank === 'number' && rank >= 1 ? rank : null
    const name = title(row)
    return {
      ...row,
      title: name,
      siteRank,
      level: attentionLevel(siteRank),
      rising: rising.has(row.to),
      hay: fold([name, row.blurb, ...row.keywords].join(' ')),
    }
  })
}

/** `todas`, the most visited (top 30 of the site) or the ones on the rise. */
export type SitePagesLevel = 'todas' | 'top' | 'alza'
export type SitePagesSort = 'visitas' | 'az'

export interface SitePagesState {
  q: string
  /** Section id, or `''` for every topic (only the index filters by topic). */
  tema: string
  nivel: SitePagesLevel
  orden: SitePagesSort
}

export function filterSitePages(
  views: readonly SitePageView[],
  state: Pick<SitePagesState, 'q' | 'tema' | 'nivel'>
): SitePageView[] {
  const terms = fold(state.q.trim()).split(/\s+/).filter(Boolean)
  return views.filter(
    view =>
      (!state.tema || view.section === state.tema) &&
      (state.nivel !== 'top' || view.level >= 4) &&
      (state.nivel !== 'alza' || view.rising) &&
      terms.every(term => view.hay.includes(term))
  )
}

/**
 * `visitas`: by site rank, the unmeasured ones last in alphabetical order. `az`: by title. Both
 * are stable over the input, which is the menu's own order.
 */
export function sortSitePages(
  views: readonly SitePageView[],
  orden: SitePagesSort,
  locale = 'es'
): SitePageView[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true })
  const byTitle = (a: SitePageView, b: SitePageView) => collator.compare(a.title, b.title)
  return [...views].sort((a, b) => {
    if (orden === 'visitas') {
      if (a.siteRank !== b.siteRank) {
        if (a.siteRank === null) return 1
        if (b.siteRank === null) return -1
        return a.siteRank - b.siteRank
      }
    }
    return byTitle(a, b)
  })
}

// --- The state lives in the URL, so a filter is a link. ---

const LEVELS: readonly SitePagesLevel[] = ['todas', 'top', 'alza']

export function parseSitePagesQuery(
  query: Record<string, unknown>,
  topicIds: readonly string[],
  hasOrder: boolean
): SitePagesState {
  const one = (value: unknown): string =>
    typeof value === 'string' ? value : Array.isArray(value) ? one(value[0]) : ''
  const nivel = one(query.nivel) as SitePagesLevel
  const orden = one(query.orden)
  const tema = one(query.tema)
  return {
    q: one(query.q).slice(0, SITE_PAGES_SEARCH_MAX),
    tema: topicIds.includes(tema) ? tema : '',
    nivel: hasOrder && LEVELS.includes(nivel) ? nivel : 'todas',
    orden: !hasOrder || orden === 'az' ? 'az' : 'visitas',
  }
}

/** The query of a state; defaults are left out so the plain page has the plain URL. */
export function sitePagesQuery(state: SitePagesState, hasOrder: boolean): Record<string, string> {
  const out: Record<string, string> = {}
  const q = state.q.trim()
  if (q) out.q = q
  if (state.tema) out.tema = state.tema
  if (hasOrder && state.nivel !== 'todas') out.nivel = state.nivel
  if (hasOrder && state.orden === 'az') out.orden = 'az'
  return out
}
