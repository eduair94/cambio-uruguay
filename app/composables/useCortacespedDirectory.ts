import type { ClosedMode } from '~/composables/useClosedMode'
import {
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
 * El estado de /cortadoras-de-cesped-uruguay y de su página de lo que ya no se ofrece: la búsqueda de
 * la dirección, la respuesta y cómo se cambia. La lista la dibuja components/cortacesped/Directory.vue.
 */
export async function useCortacespedDirectory(closed: ClosedMode | null = null) {
  const route = useRoute()
  const router = useRouter()
  const track = useTrack()
  const load = cortacespedLoader(closed)

  const query = computed<CortacespedQuery>(() =>
    cortacespedNormalizeQuery(route.query as Record<string, unknown>)
  )
  const { data, pending } = await useAsyncData(
    closed ? 'cortacesped-cerrados' : 'cortacesped-directorio',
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
    router.replace({ query: { ...cortacespedQueryParams(next), ...closed?.next() } })
  }

  return { query, data, pending, payload, chips, update }
}
