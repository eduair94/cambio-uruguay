import {
  type ResidencialZone,
  type ResidencialesQuery,
  type ResidencialesResponse,
  residencialesList,
  residencialesNormalizeQuery,
  residencialesQueryParams,
} from '~/utils/residenciales'

/**
 * La lista de /residenciales-para-adultos-mayores-uruguay o la de una de sus zonas: la búsqueda vive en
 * la URL, la página la pide al servidor y `ResidencialesDirectory` la dibuja. La página espera `ready`.
 */
export function useResidencialesDirectory(zone: ResidencialZone | null) {
  const route = useRoute()
  const query = computed(() => residencialesNormalizeQuery(zone, route.query))
  /** Lo que cambia la lista: pasar al mapa no la vuelve a pedir. */
  const listParams = (next: ResidencialesQuery) => {
    const { vista: _view, ...params } = residencialesQueryParams(next)
    return params
  }
  const fetchList = (next: ResidencialesQuery, signal?: AbortSignal) =>
    $fetch<ResidencialesResponse>('/api/residenciales', {
      query: { ...(zone ? { zona: zone.slug } : {}), ...listParams(next) },
      signal,
    })
  const request = useAsyncData(
    `residenciales-${zone?.slug ?? 'todos'}`,
    () => fetchList(query.value),
    { watch: [() => JSON.stringify(listParams(query.value))] }
  )
  /** Con la forma vacía como piso: la página se dibuja aunque la API no conteste, y lo dice. */
  const payload = computed(() => request.data.value ?? residencialesList(null, zone, query.value))
  /** Una búsqueda, un filtro o la página 2 son vistas de la misma lista: se siguen, no se indexan. */
  const isView = computed(() => Object.keys(residencialesQueryParams(query.value)).length > 0)
  return { zone, query, payload, isView, fetchList, pending: request.pending, ready: request }
}

export type ResidencialesDirectoryState = ReturnType<typeof useResidencialesDirectory>
