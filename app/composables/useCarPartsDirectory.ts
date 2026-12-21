import {
  CAR_PARTS_TRACKED_SORTS,
  CAR_PARTS_TRACKED_VALUES,
  carPartsEmptyList,
  carPartsLocation,
  carPartsNormalizeQuery,
  carPartsQueryParams,
  type CarPartsListResponse,
  type CarPartsQuery,
} from '~/utils/carPartsDirectory'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'

/**
 * El estado de las dos páginas del directorio de repuestos (/repuestos-de-autos-uruguay y
 * /repuestos-de-autos-uruguay/<marca>): la consulta que dice la URL, la respuesta de la API y la
 * única manera de cambiarla. `brand` es el parámetro de ruta de la página de marca.
 *
 * `async` porque la lectura de servidor se espera en el setup; las páginas hacen `await`.
 */
export async function useCarPartsDirectory(brand = '') {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()

  const query = computed<CarPartsQuery>(() =>
    carPartsNormalizeQuery({
      ...(route.query as Record<string, unknown>),
      marca: brand || route.query.marca,
    })
  )

  const target = (next: CarPartsQuery) => {
    const location = carPartsLocation(next)
    return { path: localePath(location.path), query: location.query }
  }

  // `?marca=fiat` en el directorio general es la página de Fiat: una sola dirección por búsqueda.
  if (!brand && query.value.marca)
    await navigateTo(target(query.value), { replace: true, redirectCode: 301 })

  const { data, pending } = await useAsyncData(
    `repuestos-${brand || 'todo'}`,
    () =>
      $fetch<CarPartsListResponse>('/api/repuestos', { query: carPartsQueryParams(query.value) }),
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
    const samePage = next.marca === query.value.marca
    return samePage ? router.replace(target(next)) : router.push(target(next))
  }

  return { query, payload, pending, update }
}
