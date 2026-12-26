import type { ClosedMode } from '~/composables/useClosedMode'
import {
  COMPUTADORAS_PATH,
  COMPUTER_SORTS,
  COMPUTER_TRACKED_VALUES,
  computerEmptyList,
  computerNormalizeQuery,
  computerQueryParams,
  type ComputerListResponse,
  type ComputerQuery,
} from '~/utils/computadoras'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'

/** Pide una página de la lista; `key` es la búsqueda sin la página. */
export function computerLoader(closed: ClosedMode | null) {
  const params = (query: ComputerQuery) => ({ ...computerQueryParams(query), ...closed?.applied() })
  const load = (query: ComputerQuery, signal?: AbortSignal) =>
    $fetch<ComputerListResponse>(closed ? '/api/computadoras/vendidos' : '/api/computadoras', {
      query: params(query),
      signal,
    })
  return Object.assign(load, {
    key: (query: ComputerQuery) => JSON.stringify(params({ ...query, pagina: 1 })),
  })
}

/**
 * El estado de /computadoras-usadas-uruguay, de sus páginas de búsqueda (`landing`, un filtro ya
 * puesto: utils/searchLandings/) y de su página de lo que ya no se ofrece (`closed`): la búsqueda de
 * la dirección, la respuesta y cómo se cambia. La lista la dibuja components/computadoras/Results.vue.
 */
export async function useComputerDirectory(
  options: { landing?: SearchLanding; closed?: ClosedMode } = {}
) {
  const { landing, closed = null } = options
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const load = computerLoader(closed)

  const query = computed<ComputerQuery>(() =>
    computerNormalizeQuery(landingQuery(landing, route.query as Record<string, unknown>))
  )
  // Server-rendered: los precios tienen que estar en el HTML que lee el buscador, no llegar después
  // por un fetch client-only.
  const { data, pending } = await useAsyncData(
    closed ? 'computadoras-cerradas' : `computadoras-directorio:${landing?.path ?? ''}`,
    () => load(query.value),
    { watch: [query] }
  )
  /**
   * La respuesta, con la forma vacía como piso. Sin esto un fallo de red deja `data.value` en `null`
   * y la plantilla revienta antes de hidratar — y esta página TIENE que renderizar aunque el job
   * nunca haya corrido.
   */
  const payload = computed<ComputerListResponse>(
    () => data.value ?? computerEmptyList(query.value, 'unavailable')
  )

  /** La página no es un filtro: sin esto, paginar contaría como «cambió un filtro». */
  const trackedParams = (next: ComputerQuery) => {
    const { pagina: _pagina, ...rest } = computerQueryParams(next)
    return rest
  }
  function update(next: ComputerQuery) {
    // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
    // una lista fija; y el orden, si cambió (utils/directoryFilterTracking.ts). La carga de la página
    // no pasa, así que no cuenta.
    trackFilterChanges(track, 'computadoras', trackedParams(query.value), trackedParams(next), {
      values: COMPUTER_TRACKED_VALUES,
    })
    trackSortChange(track, 'computadoras', query.value.orden, next.orden, COMPUTER_SORTS)
    const params = computerQueryParams(next)
    if (!landing) return router.replace({ query: { ...params, ...closed?.next() } })
    // Mientras el filtro de la página sigue puesto la búsqueda se queda en ella; si cambia, es del
    // directorio, y «atrás» vuelve a esta página.
    const { path, query: rest } = landingLocation(landing, COMPUTADORAS_PATH, params)
    return path === landing.path
      ? router.replace({ query: rest })
      : router.push({ path: localePath(path), query: rest })
  }

  return { query, data, pending, payload, update }
}
