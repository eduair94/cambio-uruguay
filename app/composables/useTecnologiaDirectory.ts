import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'
import {
  TECNOLOGIA_PAGES,
  TECNOLOGIA_TRACKED_SORTS,
  TECNOLOGIA_TRACKED_VALUES,
  tecnologiaEmptyList,
  tecnologiaFilterChips,
  tecnologiaNormalizeQuery,
  tecnologiaQueryParams,
  type TecnologiaCategory,
  type TecnologiaListResponse,
  type TecnologiaQuery,
} from '~/utils/tecnologia'

/** Asks for one page of the list. */
export const tecnologiaLoad = (query: TecnologiaQuery, signal?: AbortSignal) =>
  $fetch<TecnologiaListResponse>('/api/tecnologia', {
    query: { categoria: query.categoria, ...tecnologiaQueryParams(query) },
    signal,
  })
/** The search without its page: what a list that grows is about. */
export const tecnologiaSearchKey = (query: TecnologiaQuery): string =>
  JSON.stringify([query.categoria, tecnologiaQueryParams({ ...query, pagina: 1 })])

/**
 * The state of /consolas-uruguay, /tablets-uruguay… and of their search pages (`landing`, a filter
 * already set: utils/searchLandings/): the search in the address, its answer and how it changes.
 */
export async function useTecnologiaDirectory(
  category: TecnologiaCategory,
  landing?: SearchLanding
) {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()

  const query = computed<TecnologiaQuery>(() =>
    tecnologiaNormalizeQuery(
      landingQuery(landing, route.query as Record<string, unknown>),
      category
    )
  )
  const { data, pending } = await useAsyncData(
    `tecnologia:${category}:${landing?.path ?? ''}`,
    () => tecnologiaLoad(query.value),
    { watch: [query] }
  )
  // The page has to draw even when the job never ran.
  const payload = computed<TecnologiaListResponse>(
    () => data.value ?? tecnologiaEmptyList(query.value, 'unavailable')
  )
  const chips = computed(() => tecnologiaFilterChips(query.value, payload.value.facets))

  const tracked = (next: TecnologiaQuery) => {
    const { pagina: _pagina, ...rest } = tecnologiaQueryParams(next)
    return rest
  }
  function update(next: TecnologiaQuery) {
    trackFilterChanges(track, 'tecnologia', tracked(query.value), tracked(next), {
      values: TECNOLOGIA_TRACKED_VALUES,
    })
    trackSortChange(track, 'tecnologia', query.value.orden, next.orden, TECNOLOGIA_TRACKED_SORTS)
    const params = tecnologiaQueryParams(next)
    if (!landing) return router.replace({ query: params })
    // While the page's own filter stands the search stays on it; once it changes, it belongs to the
    // directory, and «back» returns here.
    const { path, query: rest } = landingLocation(landing, TECNOLOGIA_PAGES[category].path, params)
    return path === landing.path
      ? router.replace({ query: rest })
      : router.push({ path: localePath(path), query: rest })
  }

  return { query, data, pending, payload, chips, update }
}
