import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import {
  FB_SEEN_STORAGE,
  parseSeen,
  rememberSeen,
  unseenPairs,
  type FacebookStates,
} from '~/utils/facebookAvailability'
import { facebookItemIdsOfMarks, type FacebookUnavailable } from '~/utils/facebookItem'
import type { ListingMark } from '~/utils/listingMarks'

/**
 * Qué avisos de Facebook de una lista de guardados ya no están a la venta (vendido, reservado,
 * pausado), y cuáles de esos esta persona todavía no vio.
 *
 * Los guardados viven sólo en este navegador, así que la pregunta sale de acá: una sola vez por
 * página, cuando la lista ya se leyó de `localStorage`, y sólo con los ids de Facebook (un guardado
 * de Mercado Libre o de una tienda no tiene qué preguntar). Se manda una lista de ids, nunca una
 * identidad, y el servidor no los registra. Si la pregunta falla, la lista queda como estaba: ninguna
 * etiqueta es mejor que una equivocada.
 *
 * Lo ya avisado se recuerda por `id~estado` (`utils/facebookAvailability.ts`), así un aviso que
 * pasa de reservado a vendido vuelve a avisarse y uno que no cambió no molesta dos veces. Con la
 * lista de guardados a la vista (`viewing`) todo lo no disponible ya está visto: ahí están las
 * etiquetas.
 */
export function useFacebookAvailability(
  marks: MaybeRefOrGetter<readonly Pick<ListingMark, 'key' | 'href'>[]>,
  options: { viewing?: MaybeRefOrGetter<boolean> } = {}
) {
  const states = ref<FacebookStates>({})
  const seen = ref<string[]>([])
  let asked = false

  const ids = computed(() => facebookItemIdsOfMarks(toValue(marks)))
  /** Los guardados no disponibles que aún no se avisaron. Un aviso ya quitado de la lista no cuenta. */
  const pending = computed(() => unseenPairs(ids.value, states.value, seen.value))
  const unseen = computed(() => pending.value.length)

  async function ask(list: readonly string[]) {
    try {
      const response = await $fetch<{ items?: Record<string, FacebookUnavailable> }>(
        '/api/facebook/estado',
        { query: { ids: list.join(',') } }
      )
      // Lo visto se lee junto con la respuesta: sin eso, el aviso titila un instante con todo «nuevo».
      seen.value = readSeen()
      states.value = response?.items ?? {}
    } catch {
      /* Sin respuesta no hay etiquetas, y la lista de guardados sigue siendo la de siempre. */
    }
  }

  // Una sola vez por página, y recién cuando hay algo que preguntar: la lista se lee al montar.
  watch(
    ids,
    list => {
      if (asked || !import.meta.client || !list.length) return
      asked = true
      void ask(list)
    },
    { immediate: true }
  )

  /** Lo que ya está a la vista (la lista de guardados abierta) deja de ser noticia. */
  function markSeen() {
    if (!pending.value.length) return
    seen.value = rememberSeen(seen.value, pending.value)
    try {
      localStorage.setItem(FB_SEEN_STORAGE, JSON.stringify(seen.value))
    } catch {
      // Sin almacenamiento se recuerda hasta cerrar la pestaña.
    }
  }

  watch([() => toValue(options.viewing) ?? false, unseen], ([viewing, count]) => {
    if (viewing && count) markSeen()
  })

  return { states, unseen, markSeen }
}

function readSeen(): string[] {
  try {
    return parseSeen(localStorage.getItem(FB_SEEN_STORAGE))
  } catch {
    return []
  }
}
