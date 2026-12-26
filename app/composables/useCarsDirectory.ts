import {
  CARS_PATH,
  CAR_SORTS,
  CAR_TRACKED_VALUES,
  carsLocation,
  carsPageParams,
  carsQueryParams,
  normalizeCarsQuery,
  type CarsQuery,
  type CarsResponse,
} from '~/utils/cars'
import { landingLocation, landingQuery, type SearchLanding } from '~/utils/searchLandings/core'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'

/** La consulta como texto: la misma búsqueda da la misma clave, la página incluida. */
const queryKey = (value: CarsQuery) => JSON.stringify(carsQueryParams(value))

/**
 * El estado de las dos páginas del buscador de autos (/autos-usados-uruguay y /autos-0km-uruguay): la
 * consulta que dice la URL, la respuesta de la API y la única manera de cambiarla. `scope` es la
 * página; los usados pueden sumar los 0 km con `?estado=todos`, y buscar sólo 0 km es la otra página.
 * `landing`: los usados como página de búsqueda, con un filtro ya puesto (utils/searchLandings/).
 *
 * `async` porque la lectura de servidor se espera en el setup; las páginas hacen `await`.
 */
export async function useCarsDirectory(scope: 'usados' | '0km', landing?: SearchLanding) {
  const route = useRoute()
  const router = useRouter()
  const localePath = useLocalePath()
  const track = useTrack()

  const query = computed<CarsQuery>(() =>
    normalizeCarsQuery({
      ...landingQuery(landing, route.query as Record<string, unknown>),
      ...(scope === '0km' && { estado: '0km' }),
    })
  )
  const target = (next: CarsQuery) => {
    const location = carsLocation(next)
    return { path: localePath(location.path), query: location.query }
  }

  // `?estado=0km` en el directorio de usados es la página de los 0 km: una dirección por búsqueda.
  if (scope === 'usados' && query.value.estado === '0km')
    await navigateTo(target(query.value), { replace: true, redirectCode: 301 })

  const { data, error } = await useAsyncData(
    `cars-directory-${landing?.path ?? scope}`,
    () => {
      // La clave se toma al PEDIR, no al recibir: es la de la búsqueda que trae esta respuesta.
      const requested = queryKey(query.value)
      return $fetch<CarsResponse>('/api/cars', { query: carsQueryParams(query.value) }).then(
        response => ({ ...response, requested })
      )
    },
    { watch: [query] }
  )
  /** Lo que está en pantalla es de otra búsqueda: la de ahora todavía no llegó. */
  const searching = computed(
    () => !!data.value && !error.value && data.value.requested !== queryKey(query.value)
  )

  function update(next: CarsQuery) {
    // Todo cambio de filtro pasa por acá: qué filtro, por nombre, y el valor sólo si es una opción de
    // una lista fija; y el orden, si cambió (utils/directoryFilterTracking.ts). La carga de la página
    // no pasa, así que no cuenta.
    trackFilterChanges(track, 'autos', carsQueryParams(query.value), carsQueryParams(next), {
      values: CAR_TRACKED_VALUES,
    })
    if (next.estado === query.value.estado)
      trackSortChange(track, 'autos', query.value.sort, next.sort, CAR_SORTS)
    if (landing && carsLocation(next).path === CARS_PATH) {
      const { path, query: rest } = landingLocation(landing, CARS_PATH, carsPageParams(next))
      if (path === landing.path) return router.replace({ query: rest })
      return router.push({ path: localePath(path), query: rest })
    }
    // Pasar de usados a 0 km es otra página: «atrás» tiene que volver a la lista de antes.
    return carsLocation(next).path === carsLocation(query.value).path
      ? router.replace({ query: carsPageParams(next) })
      : router.push(target(next))
  }

  return { query, data, failed: computed(() => !!error.value), searching, update }
}
