import {
  LISTING_HIDDEN_LIMITS,
  LISTING_HIDDEN_PREFIX,
  reviewTotal,
  type ListingMark,
} from '~/utils/listingMarks'
import { buildListingSequence } from '~/utils/listingSequence'
import { writeListingSequence } from '~/composables/useListingNeighbors'

/**
 * El modo repaso de un directorio (docs/app/MODO_REPASO.md): la lista sin los avisos ocultos, el
 * aviso abierto en la vista rápida, y lo que se hace con él —ocultarlo, guardarlo desde las
 * cartas, deshacer lo último—. La vista rápida sólo avisa (components/directory/QuickView.vue);
 * la página pone su lista y sus guardados.
 *
 * El aviso abierto se sigue por su CLAVE y no por su posición: al ocultar uno la lista se achica,
 * y lo mismo pasa con un reporte o con la ventana del scroll; la misma posición pasaría a ser
 * otro aviso sin avisar.
 */
export interface ListingReviewOptions<T> {
  /** El directorio: nombra su lista de ocultos y sus eventos ('alquileres', 'autos'). */
  feed: string
  /** Lo cargado, con los ocultos. */
  all: () => readonly T[]
  /** El total del servidor, para «Aviso 3 de N». */
  total: () => number | null | undefined
  keyOf: (item: T) => string
  /** La clave del aviso abierto en la vista rápida; null cerrada. */
  current: Ref<string | null>
  snapshot: (item: T) => Omit<ListingMark, 'at'>
  isSaved: (key: string) => boolean
  /** false si no se pudo (el tope de guardados): la página ya le explicó por qué. */
  setSaved: (item: T, saved: boolean) => boolean
  /** Cuántos avisos hay antes del primero cargado (las páginas anteriores); 0 si no se dice. */
  offset?: () => number
}

export function useListingReview<T>(options: ListingReviewOptions<T>) {
  const { current, keyOf } = options
  const track = useTrack()

  const hidden = useListingMarks(LISTING_HIDDEN_PREFIX + options.feed, LISTING_HIDDEN_LIMITS)
  /** La lista que se ve y que recorre la vista rápida. */
  const visible = computed(() => options.all().filter(item => !hidden.has(keyOf(item))))
  /** Los ocultos de más adelante no se conocen hasta cargarlos: se restan los cargados. */
  const total = computed(() =>
    reviewTotal(options.total(), options.all().length, visible.value.length)
  )
  /** La posición del aviso abierto, para `v-model:index` de la vista rápida. */
  const index = computed<number | null>({
    get: () => {
      if (current.value === null) return null
      const found = visible.value.findIndex(item => keyOf(item) === current.value)
      return found < 0 ? null : found
    },
    set: value => {
      const item = value === null ? undefined : visible.value[value]
      current.value = item ? keyOf(item) : null
    },
  })
  const isVisible = (key: string) => visible.value.some(item => keyOf(item) === key)
  // El aviso abierto salió de la lista: se cierra, en vez de mostrar el que quedó en su lugar.
  watch(visible, () => {
    if (current.value !== null && !isVisible(current.value)) current.value = null
  })

  // La lista que se ve, para que la ficha recorra «Anterior» y «Siguiente» (utils/listingSequence.ts).
  if (import.meta.client) {
    const route = useRoute()
    // Al salir hacia la ficha la lista sigue montada un momento: lo que cambie ahí no es la búsqueda.
    const page = route.path
    watch(
      visible,
      list => {
        // Una lista vacía es una búsqueda que se está pidiendo de nuevo: no borra la anterior.
        if (!list.length || route.path !== page) return
        writeListingSequence(
          options.feed,
          buildListingSequence({
            path: route.fullPath,
            offset: options.offset?.() ?? 0,
            total: options.total(),
            items: list.map(item => options.snapshot(item)),
            now: Date.now(),
          })
        )
      },
      { immediate: true }
    )
  }

  /** Se repasó hasta el último aviso cargado: la vista rápida muestra cómo seguir. */
  const ended = ref(false)
  /**
   * Lo último que se puede deshacer, con cómo deshacerlo. La vista rápida lo ofrece adentro
   * («Aviso oculto · Deshacer», o el botón de las cartas): un aviso flotante tapaba sus botones.
   */
  const last = shallowRef<{ kind: 'hide' | 'save'; revert: () => void } | null>(null)
  const lastAction = computed(() => last.value?.kind ?? null)

  // Pasar de aviso deja atrás el final; cerrar, además, lo que se podía deshacer: lo oculto se
  // recupera desde «Ver ocultos».
  watch(
    current,
    key => {
      ended.value = false
      if (key === null) last.value = null
    },
    { flush: 'sync' }
  )

  const find = (key: string | null) => {
    if (key === null) return null
    const list = visible.value
    const position = list.findIndex(item => keyOf(item) === key)
    return position < 0 ? null : { list, index: position, item: list[position]! }
  }
  /** El aviso abierto; null cerrada. */
  const currentItem = computed(() => find(current.value)?.item ?? null)

  /** Después de decidir sobre un aviso: el siguiente, o el final si era el último. */
  function advance(from: { list: readonly T[]; index: number }, removed: boolean) {
    const next = from.list[from.index + 1]
    if (next) {
      current.value = keyOf(next)
      return
    }
    const previous = from.list[from.index - 1]
    // El último: queda dibujado el anterior (o el mismo, si sigue en la lista) con el final arriba.
    if (removed) current.value = previous ? keyOf(previous) : null
    if (current.value !== null) ended.value = true
  }

  /** Lo que se hizo sobre `key` se puede deshacer, y deshacerlo vuelve a ese aviso. */
  function remember(kind: 'hide' | 'save', key: string, undoStep: () => void) {
    // Sólo con la vista rápida abierta: cerrarla olvida el último paso.
    last.value = {
      kind,
      revert: () => {
        undoStep()
        current.value = key
      },
    }
  }

  function hide() {
    const found = find(current.value)
    if (!found) return
    const before = [...hidden.items.value]
    hidden.add(options.snapshot(found.item))
    track('review_hide', { feed: options.feed })
    remember('hide', keyOf(found.item), () => hidden.restore(before))
    advance(found, true)
  }

  /** `advanceAfter`: desde las cartas guarda (nunca saca) y pasa al siguiente. */
  function save(advanceAfter: boolean) {
    const found = find(current.value)
    if (!found) return
    const was = options.isSaved(keyOf(found.item))
    if (!advanceAfter) {
      if (!options.setSaved(found.item, !was)) return
      track('review_save', { feed: options.feed, layout: 'detail', saved: !was })
      return
    }
    if (!was && !options.setSaved(found.item, true)) return
    track('review_save', { feed: options.feed, layout: 'cards', saved: true })
    remember('save', keyOf(found.item), () => {
      if (!was) options.setSaved(found.item, false)
    })
    advance(found, false)
  }

  function undoLast() {
    const step = last.value
    if (!step) return
    last.value = null
    step.revert()
    track('review_undo', { feed: options.feed, kind: step.kind })
  }

  return {
    feed: options.feed,
    keyOf,
    isSaved: options.isSaved,
    hidden,
    visible,
    total,
    index,
    currentItem,
    isVisible,
    ended: readonly(ended),
    lastAction,
    hide,
    save,
    undoLast,
  }
}

export type ListingReview<T> = ReturnType<typeof useListingReview<T>>
