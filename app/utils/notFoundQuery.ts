// What a reader was probably looking for when a link died (error.vue → components/NotFoundView.vue).
//
// A broken URL on this site is almost always a slug: `/alquileres-en-pocitos-2`, `/casa/brou/euro`,
// an old guide renamed. Its words are the best search we have, so the 404 runs them through the
// same index and scorer as /buscar and the header palette and offers the pages that answer them,
// and pre-fills the search box with them. Pure functions, run during SSR too, so the suggestions
// are anchors in the HTML.
import { scoreDocs, type SearchDoc } from './siteNav'

/** Words that carry no meaning in a slug. */
const STOP = new Set(
  'a al con de del el en la las lo los para por que un una y o the and of in do da e uy uruguay html php amp index www'.split(
    ' '
  )
)

const LOCALE_PREFIX = /^\/(?:[a-z]{2}(?:-[a-z]{2})?)(?=\/|$)/i

/**
 * The words of a dead path, in order, as a search: `/en/alquileres-en-pocitos-2` → `alquileres
 * pocitos`. Drops a locale prefix, numbers, ids, stop words and file extensions; at most five words.
 */
export function slugToQuery(path: string, locales: readonly string[] = ['en', 'pt']): string {
  let p = (path.split(/[?#]/)[0] ?? '').toLowerCase()
  try {
    p = decodeURIComponent(p)
  } catch {
    /* keep it encoded */
  }
  const prefix = LOCALE_PREFIX.exec(p)?.[0]
  if (prefix && locales.includes(prefix.slice(1))) p = p.slice(prefix.length)
  const words: string[] = []
  for (const raw of p.split(/[/\-_.+,\s]+/)) {
    const word = raw.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '')
    if (word.length < 2 || STOP.has(word)) continue
    // Ids, years, page numbers and hashes say nothing about the topic.
    if (/^\d+$/.test(word) || /^[a-z]*\d[a-z\d]{5,}$/.test(word)) continue
    if (!words.includes(word)) words.push(word)
  }
  return words.slice(0, 5).join(' ')
}

/**
 * Up to `limit` pages for those words: the whole phrase first, then each word alone, best first and
 * never twice. A "did you mean" guess counts only when nothing better turned up. Pages only (a doc
 * with `to`), never an action or an external link.
 */
export function notFoundSuggestions(
  query: string,
  docs: readonly SearchDoc[],
  limit = 5
): SearchDoc[] {
  if (!query) return []
  const out: SearchDoc[] = []
  const seen = new Set<string>()
  const take = (hits: ReturnType<typeof scoreDocs>, guesses: boolean) => {
    for (const hit of hits) {
      if (out.length >= limit) return
      if (!hit.doc.to || seen.has(hit.doc.id)) continue
      if (hit.suggestion && !guesses) continue
      seen.add(hit.doc.id)
      out.push(hit.doc)
    }
  }
  const words = query.split(' ')
  take(scoreDocs(query, docs), false)
  // Longer words first: «pocitos» says more than «casa».
  for (const word of [...words].sort((a, b) => b.length - a.length)) {
    if (word.length < 3) continue
    take(scoreDocs(word, docs), false)
  }
  if (!out.length) take(scoreDocs(query, docs), true)
  return out
}
