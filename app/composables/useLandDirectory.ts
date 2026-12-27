import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import {
  LAND_DAYS,
  LAND_DEALS_PATH,
  LAND_FEATURES,
  LAND_GAPS,
  LAND_KINDS,
  LAND_PATH,
  LAND_REASONS,
  LAND_SEA,
  LAND_SELLERS,
  LAND_SOILS,
  LAND_SORTS,
  LAND_SOURCES,
  landFilterParams,
  landNormalizeQuery,
  landQueryParams,
  type LandListResponse,
  type LandQuery,
} from '~/utils/land'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'

const ids = (options: ReadonlyArray<{ id: string }>) => options.map(({ id }) => id)
/** The values that may travel in the event: options of our own menus, never what somebody typed. */
const TRACKED = {
  tipo: ids(LAND_KINDS),
  tiene: ids(LAND_FEATURES),
  mar: ids(LAND_SEA),
  suelo: ids(LAND_SOILS),
  vende: ids(LAND_SELLERS),
  motivo: ids(LAND_REASONS),
  fuente: ids(LAND_SOURCES),
  debajo: LAND_GAPS.map(String),
  dias: LAND_DAYS,
}

/** Asks for one page of a search; the view is of the page and changes nothing in the answer. */
export function loadLand(query: LandQuery, signal?: AbortSignal) {
  const { vista: _view, ...params } = landQueryParams(query)
  return $fetch<LandListResponse>('/api/land', { query: params, signal })
}

/**
 * The state of /terrenos-en-venta-uruguay, of its search pages (`landing`: a preset,
 * utils/searchLandings/) and of /oportunidades-terrenos-uruguay (`deals`): the search in the address,
 * its answer and how it changes. components/land/Directory.vue draws it.
 */
export async function useLandDirectory(options: { landing?: SearchLanding; deals?: boolean } = {}) {
  const { landing, deals = false } = options
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const base = landing?.path ?? (deals ? LAND_DEALS_PATH : LAND_PATH)

  const query = computed<LandQuery>(() =>
    landNormalizeQuery({
      ...landingQuery(landing, route.query as Record<string, unknown>),
      ...(deals && { oportunidades: '1' }),
    })
  )
  /** The list without its page: another one is another list. */
  const searchKey = computed(() => {
    const { orden } = query.value
    return JSON.stringify({ ...landFilterParams(query.value), orden })
  })
  const { data, pending, error, refresh } = await useAsyncData(
    `terrenos:${base}`,
    () => loadLand(query.value),
    { watch: [() => `${searchKey.value}|${query.value.pagina}`] }
  )

  /** The address of a search: on the page whose preset it keeps, or on the directory. */
  function location(next: LandQuery): { path: string; query: Record<string, string> } {
    const params = landQueryParams(next)
    if (!deals) return landingLocation(landing, LAND_PATH, params)
    const { oportunidades: _preset, ...query } = params
    return { path: LAND_DEALS_PATH, query }
  }
  function update(next: LandQuery) {
    trackFilterChanges(track, 'terrenos', landFilterParams(query.value), landFilterParams(next), {
      values: TRACKED,
    })
    trackSortChange(
      track,
      'terrenos',
      query.value.orden,
      next.orden,
      LAND_SORTS.map(({ value }) => value)
    )
    const { path, query: params } = location(next)
    // On another page «back» returns to this one; on the same one it leaves the directory.
    return path === base
      ? router.replace({ query: params })
      : router.push({ path: localePath(path), query: params })
  }

  return { query, searchKey, data, pending, error, refresh, location, update }
}
