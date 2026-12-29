// What the site answers to a search, for the three places that ask: the palette, /buscar and the
// assistants' API. One function, so they never disagree.
//
// Three sources: the pages the code knows (`buildSearchIndex`), the ones that come from the database
// (`places`: a car model, a shop, a dentist, scored by the server in `/api/site/suggest`) and the
// directories, with the filters the words name already set.
//
// PURE module.
import { directorySearch, type DirectoryLink } from './searchDirectories'
import { SEARCH_LANDINGS } from './searchLandings/all'
import { searchLandingDirectory, type SearchLanding } from './searchLandings/core'
import {
  fold,
  makeDoc,
  mergeResults,
  scoreDocs,
  singular,
  type SearchDoc,
  type SearchResult,
} from './siteNav'

/** The most characters a search sends to `/api/site/suggest`. */
export const SUGGEST_Q_MAX = 80
export const SUGGEST_Q_MIN = 2
/** The most rows it answers. */
export const SUGGEST_LIMIT_MAX = 30

/** A page of the database as `/api/site/suggest` answers it. */
export interface PlaceRow extends Pick<SearchDoc, 'title' | 'description' | 'section' | 'icon'> {
  to: string
  score: number
  suggestion?: true
}

/**
 * A page about one thing (a model, a branch) goes after the page about all of them: titles that start
 * with the word put eight Motorolas over the motorbikes for "moto". Only a full title is above that.
 */
const PLACE_SCORE_MAX = 59
const FULL_TITLE_SCORE = 92
/** Below any page of the code: the rest of a family only fills the rows nobody else wants. */
const PLACE_SCORE_FILL = 1

/** The best places: a third of the rows for each family, then the rest of them while rows are left. */
export function pickPlaces(results: readonly SearchResult[], limit: number): SearchResult[] {
  const perFamily = Math.ceil(limit / 3)
  const taken = new Map<string, number>()
  const out: SearchResult[] = []
  const rest: SearchResult[] = []
  for (const result of results) {
    if (out.length >= limit) break
    const family = result.doc.to!.slice(0, result.doc.to!.lastIndexOf('/'))
    const count = taken.get(family) ?? 0
    if (count >= perFamily) {
      rest.push({ ...result, score: Math.min(result.score, PLACE_SCORE_FILL) })
      continue
    }
    taken.set(family, count + 1)
    out.push(
      result.score >= FULL_TITLE_SCORE
        ? result
        : { ...result, score: Math.min(result.score, PLACE_SCORE_MAX) }
    )
  }
  return [...out, ...rest.slice(0, limit - out.length)]
}

/** Said of anything for sale: it names neither a directory nor a filter («celular usado»). */
const SALE_WORDS = new Set(
  'uruguay comprar compra vendo venta precio usado usada segunda mano nuevo nueva de del la el en a y'
    .split(' ')
    .map(singular)
)
const wordsOf = (text: string) =>
  fold(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(singular)
const contentWords = (text: string) => wordsOf(text).filter(word => !SALE_WORDS.has(word))

/** The query asks for this search page and not for its directory: it says its filters or its name. */
function namesLanding(query: string, landing: SearchLanding, hubTitle: string): boolean {
  const asked = new Set(wordsOf(query))
  const known = new Set([...asked, ...wordsOf(hubTitle)])
  return (
    wordsOf(Object.values(landing.filters).join(' ')).every(word => asked.has(word)) ||
    contentWords(landing.name).every(word => known.has(word)) ||
    !!landing.keywords?.some(keyword => fold(keyword) === fold(query))
  )
}

const LANDING_BY_PATH = new Map(SEARCH_LANDINGS.map(landing => [landing.path, landing]))

/**
 * The same rule for the search pages of a directory. «motos» and «cortacésped» name all of them, by
 * the title of the directory or by its keywords, so the directory goes before «Motos Honda usadas»;
 * «motos honda» names one, and there the search page wins.
 */
function directoriesFirst(query: string, results: readonly SearchResult[]): SearchResult[] {
  const byPath = new Map(results.map(result => [result.doc.to, result]))
  const words = contentWords(query)
  return results.map(result => {
    const landing = LANDING_BY_PATH.get(result.doc.to ?? '')
    const hub = landing && byPath.get(searchLandingDirectory(landing.path))
    if (!hub || hub === result || namesLanding(query, landing, hub.doc.title)) return result
    const hubWords = wordsOf(`${hub.doc.title} ${hub.doc.keywords.join(' ')}`)
    if (!words.every(word => hubWords.some(part => part.startsWith(word)))) return result
    return { ...result, score: Math.min(result.score, hub.score - 1, PLACE_SCORE_MAX) }
  })
}

/**
 * «honda» is a car before it is a motorbike, and the order of the directories says so. A search page
 * of a directory that is not the first one would put the motorbikes back on top.
 */
function withoutLesserLandings(
  results: readonly SearchResult[],
  links: readonly DirectoryLink[]
): SearchResult[] {
  const lesser = new Set(links.slice(1).map(link => link.path))
  lesser.delete(links[0]?.path ?? '')
  return results.filter(
    ({ doc }) => !LANDING_BY_PATH.has(doc.to ?? '') || !lesser.has(searchLandingDirectory(doc.to!))
  )
}

export const placeRow = ({ doc, score, suggestion }: SearchResult): PlaceRow => ({
  title: doc.title,
  description: doc.description,
  section: doc.section,
  icon: doc.icon,
  to: doc.to!,
  score,
  ...(suggestion ? { suggestion } : {}),
})

export const placeResult = ({ score, suggestion, ...row }: PlaceRow): SearchResult => ({
  doc: makeDoc({ ...row, id: `listing:${row.to}`, type: 'listing', keywords: [] }),
  score,
  ...(suggestion ? { suggestion } : {}),
})

/** "patente de un auto" is a question about cars, not a search for one: the pages answer it. */
const ABOUT = new Set(
  `patente seguro seguros prestamo prestamos credito creditos leasing garantia garantias calculadora
   calcular simulador impuesto impuestos irpf itp contrato aumento reajuste tramite tramites requisitos
   transferencia titulo multa multas libreta importar franquicia armar como que cual conviene`.split(
    /\s+/
  )
)

export interface SiteSearch {
  /** Best first. Empty when the only rows were typo rescues and a directory knows the words. */
  results: SearchResult[]
  /** The rows are a did-you-mean, not an answer. */
  suggestion: boolean
  /** The directories to offer with them, best first. */
  directories: DirectoryLink[]
  /** Neither a page nor a directory answers the words. */
  deadEnd: boolean
}

export function siteSearch(
  query: string,
  docs: readonly SearchDoc[],
  places: readonly SearchResult[] = [],
  fromPath?: string
): SiteSearch {
  if (!query.trim()) return { results: [], suggestion: false, directories: [], deadEnd: false }
  const { basis, links } = directorySearch(query, fromPath)
  const named = basis === 'query'
  const pages = directoriesFirst(query, scoreDocs(query, docs))
  const found = mergeResults(named ? withoutLesserLandings(pages, links) : pages, places)
  const suggestion = found.some(result => result.suggestion)

  if (found.length && !suggestion) {
    const about = fold(query)
      .split(/\s+/)
      .some(word => ABOUT.has(word))
    return { results: found, suggestion, directories: named && !about ? links : [], deadEnd: false }
  }
  // "cochera" is not a misspelt "cocina" when a directory knows what it is.
  return {
    results: named ? [] : found,
    suggestion: suggestion && !named,
    directories: links,
    deadEnd: !found.length && !named,
  }
}
