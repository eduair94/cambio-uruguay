import type { ClosedMode } from '~/composables/useClosedMode'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'
import {
  MOTOS_PATH,
  MOTO_SORTS,
  MOTO_TRACKED_VALUES,
  motoEmptyList,
  motoNormalizeQuery,
  motoQueryParams,
  type MotoListResponse,
  type MotoQuery,
} from '~/utils/motos'

/** Pide una página de la lista; `key` es la búsqueda con su página y `list`, sin ella. */
export function motosLoader(closed: ClosedMode | null) {
  const params = (query: MotoQuery) => ({ ...motoQueryParams(query), ...closed?.applied() })
  const load = (query: MotoQuery, signal?: AbortSignal) =>
    $fetch<MotoListResponse>(closed ? '/api/motos/vendidos' : '/api/motos', {
      query: params(query),
      signal,
    })
  const key = (query: MotoQuery) => JSON.stringify(params(query))
  return Object.assign(load, { key, list: (query: MotoQuery) => key({ ...query, page: 1 }) })
}

/**
 * El estado de /motos-usadas-uruguay, de sus páginas de búsqueda (`landing`, un filtro ya puesto:
 * utils/searchLandings/) y de su página de las que ya no se ofrecen (`closed`): la búsqueda de la
 * dirección, la respuesta y cómo se cambia. La lista la dibuja components/motos/Directory.vue.
 */
export async function useMotosDirectory({
  landing,
  closed = null,
}: { landing?: SearchLanding; closed?: ClosedMode | null } = {}) {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const load = motosLoader(closed)

  const query = computed<MotoQuery>(() =>
    motoNormalizeQuery(landingQuery(landing, route.query as Record<string, unknown>))
  )
  // Server-rendered: los precios tienen que estar en el HTML que lee el buscador, no llegar después
  // por un fetch client-only.
  const { data } = await useAsyncData(
    closed ? 'motos-cerradas' : `motos-directorio:${landing?.path ?? ''}`,
    () => {
      // La clave se toma al PEDIR: es la de la búsqueda que trae esta respuesta.
      const requested = load.key(query.value)
      return load(query.value).then(response => ({ ...response, requested }))
    },
    { watch: [query] }
  )

  /**
   * La respuesta, con la forma vacía como piso. Sin esto un fallo de red deja `data.value` en `null`
   * y la plantilla revienta antes de hidratar — y esta página TIENE que renderizar aunque el job
   * nunca haya corrido.
   */
  const payload = computed<MotoListResponse>(
    () => data.value ?? motoEmptyList(query.value, 'unavailable')
  )
  /** Lo que está en pantalla es de otra búsqueda: la de ahora todavía no llegó. */
  const searching = computed(() => !!data.value && data.value.requested !== load.key(query.value))

  function update(next: MotoQuery) {
    const params = motoQueryParams(next)
    // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
    // una lista fija; y el orden, si cambió (utils/directoryFilterTracking.ts). La carga de la página
    // no pasa, así que no cuenta.
    trackFilterChanges(track, 'motos', motoQueryParams(query.value), params, {
      values: MOTO_TRACKED_VALUES,
    })
    trackSortChange(track, 'motos', query.value.sort, next.sort, MOTO_SORTS)
    if (!landing) return router.replace({ query: { ...params, ...closed?.next() } })
    // Mientras el filtro de la página sigue puesto la búsqueda se queda en ella; si cambia, es del
    // directorio, y «atrás» vuelve a esta página.
    const { path, query: rest } = landingLocation(landing, MOTOS_PATH, params)
    return path === landing.path
      ? router.replace({ query: rest })
      : router.push({ path: localePath(path), query: rest })
  }

  return { query, data, payload, searching, update }
}
