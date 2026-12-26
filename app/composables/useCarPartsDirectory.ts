import type { ClosedMode } from '~/composables/useClosedMode'
import {
  CAR_PARTS_TRACKED_SORTS,
  CAR_PARTS_TRACKED_VALUES,
  carPartsClosedRaw,
  carPartsEmptyList,
  carPartsLocation,
  carPartsNormalizeQuery,
  carPartsQueryParams,
  type CarPartsListResponse,
  type CarPartsQuery,
} from '~/utils/carPartsDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'

/** Pide una página de la lista; `key` es la búsqueda sin la página. */
export function carPartsLoader(closed: ClosedMode | null) {
  const params = (query: CarPartsQuery) => ({ ...carPartsQueryParams(query), ...closed?.applied() })
  const load = (query: CarPartsQuery, signal?: AbortSignal) =>
    $fetch<CarPartsListResponse>(closed ? '/api/repuestos/vendidos' : '/api/repuestos', {
      query: params(query),
      signal,
    })
  return Object.assign(load, {
    key: (query: CarPartsQuery) => JSON.stringify(params({ ...query, pagina: 1 })),
  })
}

/**
 * El estado de las dos páginas del directorio de repuestos (/repuestos-de-autos-uruguay y
 * /repuestos-de-autos-uruguay/<marca>): la consulta que dice la URL, la respuesta de la API y la
 * única manera de cambiarla. `brand` es el parámetro de ruta de la página de marca. Con
 * `closed`, la de lo que ya no se ofrece: ahí la marca es un filtro más y no una página.
 *
 * `async` porque la lectura de servidor se espera en el setup; las páginas hacen `await`.
 */
export async function useCarPartsDirectory(brand = '', closed: ClosedMode | null = null) {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()
  const load = carPartsLoader(closed)

  const query = computed<CarPartsQuery>(() =>
    carPartsNormalizeQuery(
      closed
        ? carPartsClosedRaw(route.query)
        : { ...(route.query as Record<string, unknown>), marca: brand || route.query.marca }
    )
  )

  const target = (next: CarPartsQuery) => {
    if (closed) {
      const { tipo: _tipo, ...params } = carPartsQueryParams(next)
      return { path: route.path, query: { ...params, ...closed.next() } }
    }
    const location = carPartsLocation(next)
    return { path: localePath(location.path), query: location.query }
  }

  // `?marca=fiat` en el directorio general es la página de Fiat: una sola dirección por búsqueda.
  if (!closed && !brand && query.value.marca)
    await navigateTo(target(query.value), { replace: true, redirectCode: 301 })

  const { data, pending } = await useAsyncData(
    closed ? 'repuestos-cerrados' : `repuestos-${brand || 'todo'}`,
    () => load(query.value),
    { watch: [query] }
  )

  /** Con la forma vacía como piso: la página tiene que dibujarse aunque la API no conteste. */
  const payload = computed<CarPartsListResponse>(
    () => data.value ?? carPartsEmptyList(query.value, 'unavailable')
  )

  /** La página no es un filtro: sin esto, paginar contaría como «cambió un filtro». */
  const trackedParams = (value: CarPartsQuery) => {
    const { pagina: _pagina, ...rest } = carPartsQueryParams(value)
    return rest
  }

  /** Cambiar o sacar la marca lleva a la página de esa marca; el resto queda en la query. */
  function update(next: CarPartsQuery) {
    trackFilterChanges(track, 'repuestos', trackedParams(query.value), trackedParams(next), {
      values: CAR_PARTS_TRACKED_VALUES,
    })
    trackSortChange(track, 'repuestos', query.value.orden, next.orden, CAR_PARTS_TRACKED_SORTS)
    const samePage = !!closed || next.marca === query.value.marca
    return samePage ? router.replace(target(next)) : router.push(target(next))
  }

  return { query, payload, pending, update }
}
