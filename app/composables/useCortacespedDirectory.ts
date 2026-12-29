import type { ClosedMode } from '~/composables/useClosedMode'
import {
  CORTACESPED_PATH,
  CORTACESPED_TRACKED_SORTS,
  CORTACESPED_TRACKED_VALUES,
  cortacespedEmptyList,
  cortacespedFilterChips,
  cortacespedNormalizeQuery,
  cortacespedQueryParams,
  type CortacespedListResponse,
  type CortacespedQuery,
} from '~/utils/cortacesped'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'

/** Pide una página de la lista; `key` es la búsqueda sin la página. */
export function cortacespedLoader(closed: ClosedMode | null) {
  const params = (query: CortacespedQuery) => ({
    ...cortacespedQueryParams(query),
    ...closed?.applied(),
  })
  const load = (query: CortacespedQuery, signal?: AbortSignal) =>
    $fetch<CortacespedListResponse>(closed ? '/api/cortacesped/vendidos' : '/api/cortacesped', {
      query: params(query),
      signal,
    })
  return Object.assign(load, {
    key: (query: CortacespedQuery) => JSON.stringify(params({ ...query, pagina: 1 })),
  })
}

/**
 * El estado de /cortadoras-de-cesped-uruguay, de sus páginas de búsqueda (`landing`, un filtro ya
 * puesto: utils/searchLandings/) y de su página de lo que ya no se ofrece (`closed`): la búsqueda de
 * la dirección, la respuesta y cómo se cambia. La lista la dibuja components/cortacesped/Directory.vue.
 */
export async function useCortacespedDirectory({
  landing,
  closed = null,
}: { landing?: SearchLanding; closed?: ClosedMode | null } = {}) {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const load = cortacespedLoader(closed)

  const query = computed<CortacespedQuery>(() =>
    cortacespedNormalizeQuery(landingQuery(landing, route.query as Record<string, unknown>))
  )
  const { data, pending } = await useAsyncData(
    closed ? 'cortacesped-cerrados' : `cortacesped-directorio:${landing?.path ?? ''}`,
    () => load(query.value),
    { watch: [query] }
  )
  /** La respuesta con la forma vacía como piso: la página TIENE que renderizar aunque el job nunca haya corrido. */
  const payload = computed<CortacespedListResponse>(
    () => data.value ?? cortacespedEmptyList(query.value, 'unavailable')
  )
  const chips = computed(() => cortacespedFilterChips(query.value, payload.value.facets))

  /** La página no es un filtro: sin esto, paginar contaría como «cambió un filtro». */
  const trackedParams = (next: CortacespedQuery) => {
    const { pagina: _pagina, ...rest } = cortacespedQueryParams(next)
    return rest
  }
  function update(next: CortacespedQuery) {
    // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
    // una lista fija; y el orden, si cambió (utils/directoryFilterTracking.ts). La carga de la página
    // no pasa, así que no cuenta.
    trackFilterChanges(track, 'cortacesped', trackedParams(query.value), trackedParams(next), {
      values: CORTACESPED_TRACKED_VALUES,
    })
    trackSortChange(track, 'cortacesped', query.value.orden, next.orden, CORTACESPED_TRACKED_SORTS)
    const params = cortacespedQueryParams(next)
    if (!landing) return router.replace({ query: { ...params, ...closed?.next() } })
    // Mientras el filtro de la página sigue puesto la búsqueda se queda en ella; si cambia, es del
    // directorio, y «atrás» vuelve a esta página.
    const { path, query: rest } = landingLocation(landing, CORTACESPED_PATH, params)
    return path === landing.path
      ? router.replace({ query: rest })
      : router.push({ path: localePath(path), query: rest })
  }

  return { query, data, pending, payload, chips, update }
}
