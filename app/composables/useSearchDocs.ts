import { buildSearchIndex, type SearchIndexContext } from '~/utils/searchIndex'
import type { SearchDoc } from '~/utils/siteNav'

type Guides = SearchIndexContext['guides']

/** Languages kept at once on the server: about 1,000 documents each. */
const KEPT = 6
const built = new Map<string, readonly SearchDoc[]>()

/**
 * The search index of the current language. The server keeps it between requests: it is the same for
 * everyone, and building it on each search page and each 404 held the thread for tens of milliseconds.
 */
export function useSearchDocs(guides: () => Guides = () => undefined) {
  const { locale, t } = useNuxtApp().$i18n
  return computed((): readonly SearchDoc[] => {
    const context: SearchIndexContext = { locale: locale.value, t, guides: guides() }
    if (import.meta.client) return buildSearchIndex(context)
    const key = `${context.locale}\n${context.guides ? JSON.stringify(context.guides) : ''}`
    let docs = built.get(key)
    if (!docs) {
      docs = buildSearchIndex(context)
      if (built.size >= KEPT) built.delete(built.keys().next().value!)
      built.set(key, docs)
    }
    return docs
  })
}
