import {
  DEPOSITO_TRACKED_SORTS,
  DEPOSITO_TRACKED_VALUES,
  type DepositoQuery,
  type DepositoResponse,
  type DepositoOp,
  depositoEmpty,
  depositoNormalize,
  depositoParams,
} from '~/utils/depositos'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'

/** Pide una página de la lista; `key` es la búsqueda sin la página. */
export function depositoLoader(op: DepositoOp) {
  const load = (query: DepositoQuery, signal?: AbortSignal) =>
    $fetch<DepositoResponse>('/api/depositos', {
      query: { op, ...depositoParams(query) },
      signal,
    })
  return Object.assign(load, {
    key: (query: DepositoQuery) => JSON.stringify(depositoParams({ ...query, pagina: 1 })),
  })
}

/**
 * El estado de las dos páginas de depósitos y galpones: la búsqueda de la dirección, la
 * respuesta y cómo se cambia. La página dibuja su contenido y components/depositos/Directory.vue
 * la lista.
 */
export async function useDepositosDirectory(op: DepositoOp) {
  const route = useRoute()
  const router = useRouter()
  const track = useTrack()
  const load = depositoLoader(op)

  const query = computed<DepositoQuery>(() =>
    depositoNormalize(route.query as Record<string, unknown>)
  )
  const { data, pending } = await useAsyncData(`depositos-${op}`, () => load(query.value), {
    watch: [query],
  })
  /** La forma vacía como piso: la página tiene que dibujarse aunque el job nunca haya corrido. */
  const payload = computed(() => data.value ?? depositoEmpty(query.value, 'unavailable'))

  /** La página no es un filtro: paginar no cuenta como «cambió un filtro». */
  const tracked = (next: DepositoQuery) => depositoParams({ ...next, pagina: 1 })
  function update(next: DepositoQuery) {
    trackFilterChanges(track, 'depositos', tracked(query.value), tracked(next), {
      values: DEPOSITO_TRACKED_VALUES,
    })
    trackSortChange(track, 'depositos', query.value.orden, next.orden, DEPOSITO_TRACKED_SORTS)
    router.replace({ query: depositoParams(next) })
  }

  return { query, data, pending, payload, update }
}
