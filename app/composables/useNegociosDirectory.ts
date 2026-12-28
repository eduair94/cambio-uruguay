import {
  type NegocioZone,
  type NegociosQuery,
  type NegociosResponse,
  negociosList,
  negociosNormalizeQuery,
  negociosQueryParams,
} from '~/utils/negocios'
import type { NegocioRubro } from '~/utils/negociosRubros'

/**
 * La lista de un rubro de /negocios-uruguay o la de una de sus zonas: la búsqueda vive en la URL, la página
 * la pide al servidor y `NegociosDirectory` la dibuja. La página espera `ready`.
 */
export function useNegociosDirectory(rubro: NegocioRubro, zone: NegocioZone | null) {
  const route = useRoute()
  const query = computed(() => negociosNormalizeQuery(rubro, zone, route.query))
  /** Lo que cambia la lista: pasar al mapa no la vuelve a pedir. */
  const listParams = (next: NegociosQuery) => {
    const { vista: _view, ...params } = negociosQueryParams(next)
    return params
  }
  const fetchList = (next: NegociosQuery, signal?: AbortSignal) =>
    $fetch<NegociosResponse>(`/api/negocios/${rubro.key}`, {
      query: { ...(zone ? { zona: zone.slug } : {}), ...listParams(next) },
      signal,
    })
  const request = useAsyncData(
    `negocios-${rubro.key}-${zone?.slug ?? 'todos'}`,
    () => fetchList(query.value),
    { watch: [() => JSON.stringify(listParams(query.value))] }
  )
  /** Con la forma vacía como piso: la página se dibuja aunque la API no conteste, y lo dice. */
  const payload = computed(() => request.data.value ?? negociosList(null, rubro, zone, query.value))
  /** Una búsqueda, un filtro o la página 2 son vistas de la misma lista: se siguen, no se indexan. */
  const isView = computed(() => Object.keys(negociosQueryParams(query.value)).length > 0)
  return {
    rubro,
    zone,
    query,
    payload,
    isView,
    fetchList,
    pending: request.pending,
    ready: request,
  }
}

export type NegociosDirectoryState = ReturnType<typeof useNegociosDirectory>
