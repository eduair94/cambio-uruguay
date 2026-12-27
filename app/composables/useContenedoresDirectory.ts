import {
  CONTENEDOR_TRACKED_SORTS,
  CONTENEDOR_TRACKED_VALUES,
  type ContenedorQuery,
  type ContenedorResponse,
  type ContenedorScope,
  contenedorEmpty,
  contenedorNormalize,
  contenedorParams,
} from '~/utils/contenedores'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'

/** Pide una página de la lista; `key` es la búsqueda sin la página. */
export function contenedorLoader(scope: ContenedorScope) {
  const load = (query: ContenedorQuery, signal?: AbortSignal) =>
    $fetch<ContenedorResponse>('/api/contenedores', {
      query: { ambito: scope, ...contenedorParams(query) },
      signal,
    })
  return Object.assign(load, {
    key: (query: ContenedorQuery) => JSON.stringify(contenedorParams({ ...query, pagina: 1 })),
  })
}

/**
 * El estado de /casas-contenedor-uruguay y /contenedores-uruguay: la búsqueda de la dirección, la
 * respuesta y cómo se cambia. La página dibuja su contenido y components/contenedores/Directory.vue
 * la lista.
 */
export async function useContenedoresDirectory(scope: ContenedorScope) {
  const route = useRoute()
  const router = useRouter()
  const track = useTrack()
  const load = contenedorLoader(scope)

  const query = computed<ContenedorQuery>(() =>
    contenedorNormalize(route.query as Record<string, unknown>)
  )
  const { data, pending } = await useAsyncData(`contenedores-${scope}`, () => load(query.value), {
    watch: [query],
  })
  /** La forma vacía como piso: la página tiene que dibujarse aunque el job nunca haya corrido. */
  const payload = computed(() => data.value ?? contenedorEmpty(query.value, 'unavailable'))

  /** La página no es un filtro: paginar no cuenta como «cambió un filtro». */
  const tracked = (next: ContenedorQuery) => contenedorParams({ ...next, pagina: 1 })
  function update(next: ContenedorQuery) {
    trackFilterChanges(track, 'contenedores', tracked(query.value), tracked(next), {
      values: CONTENEDOR_TRACKED_VALUES,
    })
    trackSortChange(track, 'contenedores', query.value.orden, next.orden, CONTENEDOR_TRACKED_SORTS)
    router.replace({ query: contenedorParams(next) })
  }

  return { query, data, pending, payload, update }
}
