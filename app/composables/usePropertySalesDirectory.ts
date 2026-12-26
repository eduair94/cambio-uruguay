import type { ClosedMode } from '~/composables/useClosedMode'
import {
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
  type PropertySalesQuery,
  type PropertySalesResponse,
} from '~/utils/propertySales'
import { landingQuery, type SearchLanding } from '~/utils/searchLandings/core'

/** De dónde salen la lista, los puntos y las tarjetas: lo publicado o lo que ya no se ofrece. */
export const propertySalesApi = (closed: ClosedMode | null) =>
  closed ? '/api/property-sales/vendidas' : '/api/property-sales'

/**
 * El estado de /venta-viviendas-uruguay, de sus páginas de búsqueda (`landing`) y de su página de lo
 * que ya no se ofrece (`closed`): la búsqueda de la dirección, los guardados y la respuesta. Lo dibuja
 * components/property-sales/Directory.vue.
 */
export async function usePropertySalesDirectory(
  options: { landing?: SearchLanding; closed?: ClosedMode } = {}
) {
  const { landing, closed = null } = options
  const route = useRoute()
  const favorites = usePropertySaleFavorites()
  // Cuáles de las guardadas se vendieron es otra vista que las guardadas que siguen en venta.
  const savedOnly = useState(
    closed ? 'property-sales-closed-saved-view' : 'property-sales-saved-view',
    () => false
  )
  const query = computed(() => normalizePropertySalesQuery(landingQuery(landing, route.query)))
  const savedEmpty = computed(
    () => savedOnly.value && (!favorites.ready.value || favorites.keys.value.length === 0)
  )
  const effectiveQuery = computed(() =>
    savedOnly.value
      ? { ...query.value, keys: favorites.keys.value, perPage: 48, page: 1 }
      : query.value
  )
  /** Lo que se le pide a la API, con los filtros propios de lo cerrado. */
  const paramsOf = (next: PropertySalesQuery): Record<string, string> => ({
    ...propertySalesQueryToParams(next),
    ...closed?.applied(),
  })
  const params = computed(() => paramsOf(effectiveQuery.value))
  const load = (query: Record<string, string>, signal?: AbortSignal) =>
    $fetch<PropertySalesResponse>(propertySalesApi(closed), { query, signal })
  const { data, pending, error, refresh } = await useAsyncData(
    closed ? 'property-sales-closed' : `property-sales-directory:${landing?.path ?? ''}`,
    () => (savedEmpty.value ? Promise.resolve(null) : load(params.value)),
    { watch: [params, savedEmpty] }
  )
  return {
    favorites,
    savedOnly,
    query,
    savedEmpty,
    effectiveQuery,
    params,
    paramsOf,
    load,
    data,
    pending,
    error,
    refresh,
  }
}

export type PropertySalesSearch = Awaited<ReturnType<typeof usePropertySalesDirectory>>
