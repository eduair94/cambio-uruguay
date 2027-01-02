import {
  type TiktokUyQuery,
  type TiktokUyResponse,
  tiktokUyList,
  tiktokUyNormalizeQuery,
  tiktokUyQueryParams,
} from '~/utils/tiktokUy'

/**
 * La lista de /videos-de-tiktok-uruguay: la búsqueda vive en la URL, la página la pide al servidor y
 * `VideosTiktokDirectory` la dibuja. La página espera `ready`.
 */
export function useTiktokUyDirectory() {
  const route = useRoute()
  const query = computed(() => tiktokUyNormalizeQuery(route.query))
  const fetchList = (next: TiktokUyQuery, signal?: AbortSignal) =>
    $fetch<TiktokUyResponse>('/api/videos/tiktok', { query: tiktokUyQueryParams(next), signal })
  const request = useAsyncData('tiktok-uy', () => fetchList(query.value), {
    watch: [() => JSON.stringify(tiktokUyQueryParams(query.value))],
  })
  /** Con la forma vacía como piso: la página se dibuja aunque la API no conteste, y lo dice. */
  const payload = computed(() => request.data.value ?? tiktokUyList(null, query.value))
  /** Una búsqueda, un filtro o la página 2 son vistas de la misma lista: se siguen, no se indexan. */
  const isView = computed(() => Object.keys(tiktokUyQueryParams(query.value)).length > 0)
  return { query, payload, isView, fetchList, pending: request.pending, ready: request }
}

export type TiktokUyDirectoryState = ReturnType<typeof useTiktokUyDirectory>
