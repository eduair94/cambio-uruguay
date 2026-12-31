import {
  premisesList,
  type PremisesQuery,
  premisesQuery,
  premisesQueryParams,
  type PremisesResponse,
} from '~/utils/negocioLocales'

/**
 * La lista de /donde-abrir-un-restaurante-uruguay: la búsqueda vive en la URL, la página la pide al servidor y
 * `NegocioLocalesDirectory` la dibuja. La página espera `ready`.
 */
export function usePremisesDirectory() {
  const route = useRoute()
  const query = computed(() => premisesQuery(route.query))
  /** Lo que cambia la lista: pasar al mapa no la vuelve a pedir. */
  const listParams = (next: PremisesQuery) => {
    const { vista: _view, ...params } = premisesQueryParams(next)
    return params
  }
  const fetchList = (next: PremisesQuery, signal?: AbortSignal) =>
    $fetch<PremisesResponse>('/api/negocio-locales', { query: listParams(next), signal })
  const request = useAsyncData('negocio-locales', () => fetchList(query.value), {
    watch: [() => JSON.stringify(listParams(query.value))],
  })
  /** Con la forma vacía como piso: la página se dibuja aunque la API no conteste, y lo dice. */
  const payload = computed(() => request.data.value ?? premisesList(null, query.value))
  /** Una búsqueda, un filtro o la página 2 son vistas de la misma lista: se siguen, no se indexan. */
  const isView = computed(() => Object.keys(premisesQueryParams(query.value)).length > 0)
  return { query, payload, isView, fetchList, pending: request.pending, ready: request }
}

export type PremisesDirectoryState = ReturnType<typeof usePremisesDirectory>
