// The guides index (/guias): which guides it lists, in what order, and what a filter leaves.
//
// PURE module (no Vue/Nuxt runtime, relative imports only), so the page, the API route and the
// tests share one definition of "most read", "most recent" and "matches the search".
//
// WHY THIS EXISTS (measured 2026-12-02 on the published page and 28 days of Uruguayan visits):
// the index listed its 166 guides in the order they were added to the catalogue, so it opened
// with the June guides. 17 of the 20 most-read guides sat after position 100, none in the
// first 30, and the most-read one was 61 phone screens down. The read order comes from the daily
// analytics job as a list of slugs and nothing else (`classes/site-analytics/pageRanking.ts`,
// `guideOrderOf`): no figure per guide ever reaches the page.
import type { Guide } from './guides'
import type { GuideHub } from './guideHubs'

/** A read order older than this is ignored: the page falls back to "most recent". */
export const GUIDE_ORDER_MAX_AGE_DAYS = 3
/** Longest search the index accepts (same bound as the other directories' search boxes). */
export const GUIDE_SEARCH_MAX = 60
/** How many guides the "new and updated" block shows. */
export const GUIDE_NEWEST = 3
/** How many guides the "most read" block at the foot of a guide shows. */
export const GUIDE_MOST_READ = 4

export type GuideSort = 'leidas' | 'recientes'

/** What the index needs of a guide. Built once from the catalogue. */
export interface GuideIndexRow {
  slug: string
  title: string
  description: string
  /** ISO date (`YYYY-MM-DD`). */
  updatedAt: string
  /** Slug of the guide's topic hub, or `''` for a guide that belongs to none. */
  theme: string
  /** The hub's short label, or `''`. */
  themeLabel: string
}

export interface GuideTheme {
  slug: string
  label: string
  count: number
}

export interface GuideIndexState {
  q: string
  tema: string
  orden: GuideSort
}

/** The read order as the page receives it. An empty `order` means "not available". */
export interface GuideReadOrder {
  /** ISO timestamp of the analytics run, or `null` when there is no usable order. */
  asOf: string | null
  order: string[]
}

export const NO_READ_ORDER: GuideReadOrder = Object.freeze({
  asOf: null,
  order: [],
}) as GuideReadOrder

/**
 * Everything the index page needs, as `/api/guides-index` returns it. The page never imports the
 * guide catalogue itself: that is 1.6 MB of source for a list of titles.
 */
export interface GuideIndexData {
  rows: GuideIndexRow[]
  themes: GuideTheme[]
  /** Slugs in read order, already limited to guides of the catalogue. Empty = not available. */
  order: string[]
  /** When the read order was measured, or `null` without one. */
  asOf: string | null
}

export const EMPTY_GUIDE_INDEX: GuideIndexData = Object.freeze({
  rows: [],
  themes: [],
  order: [],
  asOf: null,
}) as GuideIndexData

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Turns the stored document into the order the page may use. Missing, malformed or stale input
 * all end in {@link NO_READ_ORDER}: absence is never a ranking.
 */
export function guideReadOrder(doc: unknown, nowMs: number): GuideReadOrder {
  if (!doc || typeof doc !== 'object') return NO_READ_ORDER
  const { asOf, guideOrder } = doc as { asOf?: unknown; guideOrder?: unknown }
  if (typeof asOf !== 'string' || !Array.isArray(guideOrder)) return NO_READ_ORDER
  const at = Date.parse(asOf)
  if (!Number.isFinite(at)) return NO_READ_ORDER
  if (nowMs - at > GUIDE_ORDER_MAX_AGE_DAYS * 86_400_000) return NO_READ_ORDER
  const order = [
    ...new Set(guideOrder.filter((s): s is string => typeof s === 'string' && SLUG.test(s))),
  ]
  return order.length ? { asOf, order } : NO_READ_ORDER
}

/** What `/api/guides-most-read` returns: the block at the foot of a guide. */
export interface GuideMostRead {
  rows: GuideIndexRow[]
  /** How many guides the catalogue has, for "see all N guides". */
  total: number
}

export const NO_MOST_READ: GuideMostRead = Object.freeze({ rows: [], total: 0 }) as GuideMostRead

/**
 * The first `limit` guides of the read order, without the one being read. No read order, no
 * rows: the block is a ranking, and a list by date under that title would be a lie.
 */
export function mostReadGuideRows(
  rows: readonly GuideIndexRow[],
  order: readonly string[],
  exclude: string,
  limit: number
): GuideIndexRow[] {
  const bySlug = new Map(rows.map(row => [row.slug, row]))
  const out: GuideIndexRow[] = []
  for (const slug of order) {
    if (out.length >= limit) break
    if (slug === exclude) continue
    const row = bySlug.get(slug)
    if (row) out.push(row)
  }
  return out
}

/** The themes of the filter: one per hub, most guides first, then by label. */
export function guideThemes(hubs: readonly GuideHub[]): GuideTheme[] {
  return hubs
    .map(hub => ({ slug: hub.slug, label: hub.label, count: hub.guideSlugs.length }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
}

/**
 * One row per guide, with its theme resolved. Catalogue order is kept (it is the tie-breaker).
 *
 * The parameter is `catalogue`, NOT `guides`, and that is load-bearing. Nuxt's auto-import does
 * not tell a parameter from a use: it saw the name of an export of `utils/guides.ts` in this
 * file and added `import { guides } from '~/utils/guides'` to it. Nothing used the import, but it
 * shipped the whole catalogue (1.47 MB of JS) with the index, the one page built not to load it
 * (measured on the published page, 2026-12-03; `tests/unit/guideIndexBrowser.test.ts` guards it).
 */
export function guideIndexRows(
  catalogue: readonly Guide[],
  hubs: readonly GuideHub[]
): GuideIndexRow[] {
  const hubOf = new Map<string, GuideHub>()
  for (const hub of hubs) for (const slug of hub.guideSlugs) hubOf.set(slug, hub)
  return catalogue.map(guide => {
    const hub = hubOf.get(guide.slug)
    return {
      slug: guide.slug,
      title: guide.title,
      description: guide.description,
      updatedAt: guide.updatedAt,
      theme: hub?.slug ?? '',
      themeLabel: hub?.label ?? '',
    }
  })
}

/** Lower case, no accents, single spaces: "Prescripción  " and "prescripcion" are the same search. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Rows of a theme (when one is chosen) whose title, description or theme contain every word. */
export function filterGuideRows(
  rows: readonly GuideIndexRow[],
  filter: { q: string; tema: string }
): GuideIndexRow[] {
  const words = normalizeSearch(filter.q).split(' ').filter(Boolean)
  return rows.filter(row => {
    if (filter.tema && row.theme !== filter.tema) return false
    if (!words.length) return true
    const haystack = normalizeSearch(`${row.title} ${row.description} ${row.themeLabel}`)
    return words.every(word => haystack.includes(word))
  })
}

const byDate = (a: GuideIndexRow, b: GuideIndexRow) => b.updatedAt.localeCompare(a.updatedAt)

/**
 * `leidas`: guides in the read order first, in that order; the ones nobody visited follow by date.
 * `recientes`: newest first. Both are stable, so ties keep the catalogue order.
 */
export function sortGuideRows(
  rows: readonly GuideIndexRow[],
  sort: GuideSort,
  order: readonly string[]
): GuideIndexRow[] {
  if (sort === 'recientes' || !order.length) return [...rows].sort(byDate)
  const rank = new Map(order.map((slug, i) => [slug, i]))
  const at = (row: GuideIndexRow) => rank.get(row.slug) ?? Number.POSITIVE_INFINITY
  return [...rows].sort((a, b) => {
    const ra = at(a)
    const rb = at(b)
    if (ra !== rb) return ra < rb ? -1 : 1
    return byDate(a, b)
  })
}

export interface GuideMonthGroup {
  /** `YYYY-MM`. */
  month: string
  rows: GuideIndexRow[]
}

/** Consecutive rows of the same month, for the "most recent" order. Expects rows sorted by date. */
export function groupGuideRowsByMonth(rows: readonly GuideIndexRow[]): GuideMonthGroup[] {
  const groups: GuideMonthGroup[] = []
  for (const row of rows) {
    const month = row.updatedAt.slice(0, 7)
    const last = groups[groups.length - 1]
    if (last && last.month === month) last.rows.push(row)
    else groups.push({ month, rows: [row] })
  }
  return groups
}

const first = (value: unknown): string => {
  const one = Array.isArray(value) ? value[0] : value
  return typeof one === 'string' ? one : ''
}

/**
 * Reads the index state from a URL query. Unknown themes and orders are dropped rather than
 * trusted, and without a read order the only order is "most recent".
 */
export function parseGuideIndexQuery(
  query: Record<string, unknown>,
  themeSlugs: readonly string[],
  hasReadOrder: boolean
): GuideIndexState {
  const tema = first(query.tema)
  const orden = first(query.orden)
  return {
    q: first(query.q).slice(0, GUIDE_SEARCH_MAX),
    tema: themeSlugs.includes(tema) ? tema : '',
    orden: !hasReadOrder || orden === 'recientes' ? 'recientes' : 'leidas',
  }
}

/** The query that reproduces a state. Defaults are left out, so the plain index has no query. */
export function guideIndexQuery(
  state: GuideIndexState,
  hasReadOrder: boolean
): Record<string, string> {
  const query: Record<string, string> = {}
  const q = state.q.trim()
  if (q) query.q = q
  if (state.tema) query.tema = state.tema
  if (hasReadOrder && state.orden === 'recientes') query.orden = 'recientes'
  return query
}
