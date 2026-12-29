import {
  PHONES_PATH,
  PHONE_SORTS,
  PHONE_TRACKED_VALUES,
  phoneDirectoryCards,
  phoneNormalizeQuery,
  phoneQueryParams,
  type PhoneQuery,
} from '~/utils/phoneDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import type { PhoneHubResponse } from '~/utils/phones'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'

/**
 * The state of /celulares-uruguay and of its search pages (`landing`, a filter already set:
 * utils/searchLandings/): the search in the address, the catalogue and how a filter changes it. The
 * list is drawn by components/phones/Directory.vue.
 */
export async function usePhonesDirectory({ landing }: { landing?: SearchLanding } = {}) {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()

  const query = computed<PhoneQuery>(() =>
    phoneNormalizeQuery(landingQuery(landing, route.query as Record<string, unknown>))
  )
  // Each combination of filters is a thin copy of the directory: only its own address is indexed. A
  // search page decides for itself (useSearchLandingSeo).
  if (!landing)
    useSeoMeta({
      robots: () =>
        Object.keys(phoneQueryParams(query.value)).length ? 'noindex, follow' : ROBOTS_INDEXABLE,
    })
  // Server-rendered: the prices have to be in the HTML a search engine reads.
  const { data } = await useFetch<PhoneHubResponse>('/api/phones', { key: 'phones-hub' })
  const cards = computed(() => phoneDirectoryCards(data.value))

  function update(next: PhoneQuery) {
    const params = phoneQueryParams(next)
    trackFilterChanges(track, 'celulares', phoneQueryParams(query.value), params, {
      values: PHONE_TRACKED_VALUES,
    })
    trackSortChange(track, 'celulares', query.value.orden, next.orden, PHONE_SORTS)
    if (!landing) return router.replace({ query: params })
    // While the page's own filter stands the search stays on it; once it changes, it is the
    // directory's, and «back» returns here.
    const { path, query: rest } = landingLocation(landing, PHONES_PATH, params)
    return path === landing.path
      ? router.replace({ query: rest })
      : router.push({ path: localePath(path), query: rest })
  }

  return { data, cards, query, update }
}
