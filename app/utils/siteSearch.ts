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
    // «monoambientes» loses its «es»: the singular loses its «e» too, or the two never meet.
    .map(word => (word.length >= 7 && word.endsWith('e') ? word.slice(0, -1) : word))
const contentWords = (text: string) => wordsOf(text).filter(word => !SALE_WORDS.has(word))

/** Used, new or cheap, in either gender: what tells «Celulares usados» from the whole directory. */
const CONDITION = /^(usad|nuev|barat)[oa]$/
const conditionsOf = (words: Iterable<string>) =>
  [...words].flatMap(word => CONDITION.exec(word)?.[1] ?? [])

const LANDING_BY_PATH = new Map(SEARCH_LANDINGS.map(landing => [landing.path, landing]))

/**
 * «honda» is a car before it is a motorbike: a brand of both opens the cars, and the page of the
 * motorbikes would put them back on top. Only these two directories share their brands.
 */
const CARS = '/autos-usados-uruguay'
const MOTORBIKES = '/motos-usadas-uruguay'

const compact = (text: string) => fold(text).replace(/[^a-z0-9]/g, '')

/** The words of a search page, read once: the palette searches on every letter. */
interface LandingWords {
  filters: string[]
  name: string[]
  conditions: string[]
  /** Those of its name, its filters and what it lists. */
  main: Set<string>
  /** Those and its keywords. */
  own: Set<string>
  /** Whole names, without spaces: «minipc» is «mini PC». */
  whole: Set<string>
}
const landingWords = new Map<SearchLanding, LandingWords>()
function wordsOfLanding(landing: SearchLanding, doc: SearchDoc): LandingWords {
  let words = landingWords.get(landing)
  if (!words) {
    const values = Object.values(landing.filters)
    const keywords = [...(landing.keywords ?? []), ...doc.keywords]
    words = {
      filters: wordsOf(values.join(' ')),
      name: contentWords(landing.name),
      conditions: conditionsOf(wordsOf(landing.name)),
      main: new Set(wordsOf([landing.name, landing.noun, ...values].join(' '))),
      own: new Set(wordsOf([landing.name, ...keywords, ...values].join(' '))),
      whole: new Set(
        [landing.name, landing.noun, doc.title, values.join(''), ...keywords].map(compact)
      ),
    }
    landingWords.set(landing, words)
  }
  return words
}

interface HubWords {
  title: string[]
  /** Those of its title and its keywords. */
  all: string[]
}
const hubWords = new WeakMap<SearchDoc, HubWords>()
const NO_HUB: HubWords = { title: [], all: [] }
function wordsOfHub(hub: SearchDoc | undefined): HubWords {
  if (!hub) return NO_HUB
  let words = hubWords.get(hub)
  if (!words) {
    const title = wordsOf(hub.title)
    words = { title, all: [...title, ...wordsOf(hub.keywords.join(' '))] }
    hubWords.set(hub, words)
  }
  return words
}

/**
 * The query asks for this search page and not for its directory: it says its filters or its name.
 * A page of used or cheap things needs the word: «cortadora en venta» is not «Cortadoras usadas».
 */
function namesLanding(asked: readonly string[], page: LandingWords, hubTitle: readonly string[]) {
  const known = new Set([...asked, ...hubTitle])
  const conditions = new Set(conditionsOf(known))
  return (
    page.filters.every(word => asked.includes(word)) ||
    (page.name.every(word => known.has(word)) &&
      page.conditions.every(condition => conditions.has(condition)))
  )
}

/**
 * The page answers the filters that the words became in its directory: it has them all, or it is
 * one of them («alquiler apartamento maldonado» is a rental in Maldonado). «scooter 125» became
 * `tipo=scooter`: the page of the 125 is about something else.
 */
function answersLink(landing: SearchLanding, link: DirectoryLink): 'whole' | 'part' | null {
  const asked = [...new URLSearchParams(link.search)].filter(([key]) => key !== 'q')
  const all = asked.every(([key]) => key in landing.filters)
  const only = Object.entries(landing.filters).every(([key, value]) =>
    asked.some(([name, said]) => name === key && fold(said) === fold(value))
  )
  return all && only ? 'whole' : all || only ? 'part' : null
}

/**
 * The same rule for the search pages of a directory. «motos» and «cortacésped» name all of them, by
 * the title of the directory or by its keywords, so the directory goes before «Motos Honda usadas»;
 * «motos honda» names one, and there the search page wins.
 *
 * A search page can also match by its lead alone: «moto en venta» found the Motorola phones. When the
 * words name a directory (`links`), a page that does not answer them is left out and the directory,
 * with its filters set, is the answer. When they name none, only a page they name whole stays:
 * «comprar dólares baratos» is not a motorbike.
 */
function rankLandings(
  query: string,
  results: readonly SearchResult[],
  docs: readonly SearchDoc[],
  links: readonly DirectoryLink[]
): SearchResult[] {
  if (!results.some(({ doc }) => LANDING_BY_PATH.has(doc.to ?? ''))) return [...results]
  const scores = new Map(results.map(({ doc, score }) => [doc.to, score]))
  const hubs = new Map(docs.map(doc => [doc.to, doc]))
  const asked = wordsOf(query)
  const words = contentWords(query)
  const whole = compact(query)
  const carsFirst = links[0]?.path === CARS && links.some(link => link.path === MOTORBIKES)

  return results.flatMap(result => {
    const landing = LANDING_BY_PATH.get(result.doc.to ?? '')
    if (!landing) return [result]
    const directory = searchLandingDirectory(landing.path)
    if (directory === landing.path) return [result]
    if (carsFirst && directory === MOTORBIKES) return []

    const page = wordsOfLanding(landing, result.doc)
    if (page.whole.has(whole)) return [result]
    const hub = wordsOfHub(hubs.get(directory))
    const link = links.find(item => item.path === directory)
    const answer = link && answersLink(landing, link)
    const names = answer === 'whole' || namesLanding(asked, page, hub.title)
    const said = words.every(word => page.own.has(word) || hub.all.includes(word))
    const capped = (max: number) => [{ ...result, score: Math.min(result.score, max) }]
    if (link) {
      if (!answer) return []
    } else if (links.length) {
      // Of a directory the words do not name, only a page that says all of them: «tv samsung» is
      // not a phone.
      if (!names || !said) return []
    } else {
      if (!words.every(word => page.main.has(word) || hub.title.includes(word))) return []
      // «tractor» is what the page lists; «batería» is only how some of its mowers work.
      if (!page.name.slice(0, 1).every(word => words.includes(word)))
        return capped(PLACE_SCORE_FILL)
    }
    // With a word it does not say, the page of that model goes first: «iphone 13».
    if (names) return said ? [result] : capped(PLACE_SCORE_MAX - 1)
    // A word that the directory does not say and the name of the page does: «alquiler barato».
    if (words.some(word => page.main.has(word) && !hub.all.some(part => part.startsWith(word))))
      return [result]
    const hubScore = scores.get(directory)
    if (hubScore === undefined) return []
    return capped(Math.min(hubScore - 1, PLACE_SCORE_MAX))
  })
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
  const pages = rankLandings(query, scoreDocs(query, docs), docs, named ? links : [])
  const found = mergeResults(pages, places)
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
