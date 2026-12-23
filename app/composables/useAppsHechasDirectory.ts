import {
  type AppsHechasResponse,
  type AppsHechasScope,
  appsHechasList,
  appsHechasNormalizeQuery,
  appsHechasQueryParams,
} from '~/utils/appsHechasDirectory'

/**
 * La lista de /apps-hechas-en-uruguay o de /juegos-hechos-en-uruguay: la búsqueda vive en la URL, la
 * página la pide al servidor y `AppsHechasDirectory` la dibuja. La página espera `ready` en su setup.
 *
 *     const directory = useAppsHechasDirectory('juegos')
 *     await directory.ready
 */
export function useAppsHechasDirectory(scope: AppsHechasScope) {
  const route = useRoute()
  const query = computed(() => appsHechasNormalizeQuery(scope, route.query))
  // `coleccion` viaja siempre: sin ella la dirección sería la de la lista entera de antes, que el
  // borde puede tener guardada con la otra forma.
  const request = useAsyncData(
    `apps-hechas-${scope}`,
    () =>
      $fetch<AppsHechasResponse>('/api/apps-hechas', {
        query: { coleccion: scope, ...appsHechasQueryParams(scope, query.value) },
      }),
    { watch: [query] }
  )
  /** Con la forma vacía como piso: la página se dibuja aunque la API no conteste, y lo dice. */
  const payload = computed(() => request.data.value ?? appsHechasList([], scope, query.value, true))
  /** Una búsqueda, un filtro o la página 2 son vistas de la misma lista: se siguen, no se indexan. */
  const isView = computed(() => Object.keys(appsHechasQueryParams(scope, query.value)).length > 0)
  return { scope, query, payload, isView, pending: request.pending, ready: request }
}

export type AppsHechasDirectoryState = ReturnType<typeof useAppsHechasDirectory>
