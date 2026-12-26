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
    /** The server could not be asked: nothing is known about a guide this build does not carry. */
    unreachable: !!error.value && error.value.statusCode !== 404,
  }
}

/** The list of guides and their themes as published now, or `null` when it is the compiled one. */
export interface LiveGuideList {
  readonly guides: ReadonlyArray<Pick<Guide, 'slug' | 'title' | 'description' | 'tag'>>
  /** Guide slug → slug of its theme. */
  readonly themes: Readonly<Record<string, string>>
}

/**
 * For the pages that list the guides from the compiled catalogue: without it, a guide published
 * without a build is missing from them, and one that was withdrawn leaves a link to a 404.
 */
export async function useLiveGuideList() {
  const { data } = await useFetch<{ live: LiveGuideList | null }>('/api/content/guides', {
    key: 'live-guide-list',
    timeout: TIMEOUT_MS,
    default: () => NOTHING,
  })
  return computed(() => data.value?.live ?? null)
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
