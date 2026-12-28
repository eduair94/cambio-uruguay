// What the site answers to a search, for the three places that ask: the palette, /buscar and the
// assistants' API. One function, so they never disagree.
//
// Three sources: the pages the code knows (`buildSearchIndex`), the ones that come from the database
// (`places`: a car model, a shop, a dentist, scored by the server in `/api/site/suggest`) and the
// directories, with the filters the words name already set.
//
// PURE module.
import { directorySearch, type DirectoryLink } from './searchDirectories'
import {
  fold,
  makeDoc,
  mergeResults,
  scoreDocs,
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
  const found = mergeResults(scoreDocs(query, docs), places)
  const suggestion = found.some(result => result.suggestion)
  const { basis, links } = directorySearch(query, fromPath)
  const named = basis === 'query'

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
