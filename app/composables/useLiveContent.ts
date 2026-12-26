// The text of a guide or of an editorial page as the server publishes it now, over the one compiled
// in this build. The API answers `live: null` when both are the same, which is nearly always, so the
// page carries no second copy of its text. docs/app/CONTENIDO_SIN_BUILD.md.
import type { Guide } from '~/utils/guides'
import type { JsonPage } from '~/utils/jsonPage'

export interface LiveGuide {
  readonly guide: Guide
  /** Slug of its theme, or '' when it has none. */
  readonly theme: string
}

const NOTHING = { live: null }
/** The API is an update and not a dependency: it never holds a page longer than this. */
const TIMEOUT_MS = 3000

/** The live version of a guide, and whether the server says there is no such guide any more. */
export async function useLiveGuide(slug: string) {
  const { data, error } = await useFetch<{ live: LiveGuide | null }>(`/api/content/guide/${slug}`, {
    key: `live-guide-${slug}`,
    timeout: TIMEOUT_MS,
    default: () => NOTHING,
  })
  return {
    live: computed(() => data.value?.live ?? null),
    withdrawn: error.value?.statusCode === 404,
  }
}

export async function useLivePage(compiled: JsonPage) {
  const { data } = await useFetch<{ live: JsonPage | null }>('/api/content/page', {
    key: `live-page-${compiled.path}`,
    query: { path: compiled.path },
    timeout: TIMEOUT_MS,
    default: () => NOTHING,
  })
  return computed(() => data.value?.live ?? compiled)
}
