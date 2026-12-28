// The pages of the site that come from the database, ready to be searched: the addresses of the
// sitemap turned into search documents once an hour per process (`utils/searchPlaces.ts`).
//
// The sitemap source already keeps its own half-hour copy, shared by both workers, so this asks for
// that copy and never makes a query of its own. A failure keeps the previous list, and the search
// goes on without these pages rather than failing.
import { placeDocs } from '../../utils/searchPlaces'
import { pickPlaces } from '../../utils/siteSearch'
import { scoreDocs, type SearchDoc, type SearchResult } from '../../utils/siteNav'

const FRESH_MS = 60 * 60 * 1000
const RETRY_MS = 60 * 1000
/** Documents are built this many at a time: ~4,000 in one go would hold the server's only thread. */
const CHUNK = 100

/** After a deploy the sitemap can take seconds to build: the search does not wait for it. */
const FIRST_WAIT_MS = 1500
const firstWait = () => new Promise<void>(resolve => setTimeout(resolve, FIRST_WAIT_MS))
const pause = () => new Promise<void>(resolve => setImmediate(resolve))

export interface SearchPlaces {
  /** The documents, or `[]` while they were never loaded. Waits a moment for the very first load. */
  docs(): Promise<SearchDoc[]>
}

export function createSearchPlaces(
  readPaths: () => Promise<string[]>,
  now: () => number = Date.now
): SearchPlaces {
  let docs: SearchDoc[] = []
  let dueAt = 0
  let loading: Promise<void> | null = null

  async function load() {
    try {
      const paths = await readPaths()
      const next: SearchDoc[] = []
      for (let i = 0; i < paths.length; i += CHUNK) {
        next.push(...placeDocs(paths.slice(i, i + CHUNK)))
        await pause()
      }
      if (!next.length) throw new Error('the sitemap has none of these pages')
      docs = next
      dueAt = now() + FRESH_MS
    } catch (error) {
      console.warn('[search] pages of the database not loaded:', (error as Error).message)
      dueAt = now() + RETRY_MS
    } finally {
      loading = null
    }
  }

  return {
    async docs() {
      if (now() >= dueAt) loading ??= load()
      if (!docs.length && loading) await Promise.race([loading, firstWait()])
      return docs
    },
  }
}

const sitePlaces = createSearchPlaces(async () => {
  const urls = await $fetch<Array<string | { loc?: string }>>('/api/__sitemap__/urls')
  const paths = urls.map(url => (typeof url === 'string' ? url : (url.loc ?? '')))
  return [...new Set(paths.map(path => path.replace(/^https?:\/\/[^/]+/, '')))]
})

/** The pages of the database that answer `query`, best first. */
export async function searchPlaces(query: string, limit: number): Promise<SearchResult[]> {
  // A misspelt word is looked up when it is the whole search: over thousands of pages, the guess for a
  // longer one costs the server far more than it finds.
  const oneWord = !/\s/.test(query.trim())
  const results = scoreDocs(query, await sitePlaces.docs(), oneWord)
  return pickPlaces(
    results.filter(result => !result.suggestion || result.score >= 1),
    limit
  )
}
