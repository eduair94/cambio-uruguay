import type { WatchSource } from 'vue'
import { LISTING_SAVED_LIMITS, LISTING_SAVED_PREFIX, type ListingMark } from '~/utils/listingMarks'

/**
 * La vista rápida con modo repaso de un catálogo (docs/app/MODO_REPASO.md), con todo lo que la
 * página tenía que cablear a mano: el aviso abierto, la lista de guardados, volver a la tarjeta al
 * cerrar y cerrar al cambiar de búsqueda. La página pone su lista y la pinta con
 * `<LazyDirectoryReviewQuickView :review="review" :model="…">`.
 *
 * Un catálogo con favoritos propios (ventas) los pasa en `saved`; sin ellos, los guardados viven
 * en `localStorage` bajo `cu_saved_v1:<feed>` y se muestran con `DirectorySavedPanel`; además,
 * `availability` dice cuáles de esos guardados ya no están a la venta en Facebook.
 */
export interface DirectoryReviewOptions<T> {
  /** El directorio: nombra sus listas y sus eventos ('ventas', 'motos'). */
  feed: string
  /** Lo cargado, con los ocultos. */
  all: () => readonly T[]
  /** El total del servidor, para «Aviso 3 de N». */
  total: () => number | null | undefined
  keyOf: (item: T) => string
  /** Lo que se guarda para dibujar el aviso en las listas cortas sin volver a pedirlo. */
  snapshot: (item: T) => Omit<ListingMark, 'at'>
  /** El atributo que lleva la clave en la tarjeta: al cerrar, la lista vuelve a ella. */
  cardAttribute: string
  /** Favoritos que el catálogo ya tenía; sin ellos, una lista de guardados propia. */
  saved?: {
    isSaved: (key: string) => boolean
    /** false si no se pudo (el tope): el catálogo ya explicó por qué. */
    setSaved: (item: T, saved: boolean) => boolean
    count: () => number
    /** Cómo se muestran (ventas tiene su vista «Guardados» en la misma lista). */
    show: () => void
  }
  /** Otra búsqueda es otra lista: la vista rápida se cierra. */
  resetOn?: WatchSource
  /** Cuántos avisos hay antes del primero cargado: la ficha numera «Auto 3 de 120» con esto. */
  offset?: () => number
}

export function useDirectoryReview<T>(options: DirectoryReviewOptions<T>) {
  const track = useTrack()
  const current = ref<string | null>(null)
  /** La vista rápida se descarga recién la primera vez que alguien toca una foto. */
  const used = ref(false)
  const savedOpen = ref(false)

  const marks = options.saved
    ? null
    : useListingMarks(LISTING_SAVED_PREFIX + options.feed, LISTING_SAVED_LIMITS)
  const saved = options.saved ?? {
    isSaved: (key: string) => marks!.has(key),
    setSaved: (item: T, value: boolean) => {
      if (value) marks!.add(options.snapshot(item))
      else marks!.remove(options.keyOf(item))
      return true
    },
    count: () => marks!.items.value.length,
    show: () => {
      savedOpen.value = true
    },
  }
  const savedCount = computed(() => saved.count())

  // Qué guardados de Facebook ya no están a la venta (docs/app/FB_FOTOS.md). Sólo con la lista de
  // guardados propia: un catálogo con favoritos propios (ventas) no vende por Facebook. Abrir la
  // lista es verlos, y el aviso de arriba ya cumplió.
  const availability = marks
    ? useFacebookAvailability(() => marks.items.value, { viewing: savedOpen })
    : null

  const review = useListingReview<T>({
    feed: options.feed,
    all: options.all,
    total: options.total,
    keyOf: options.keyOf,
    current,
    snapshot: options.snapshot,
    isSaved: saved.isSaved,
    setSaved: saved.setSaved,
    offset: options.offset,
  })

  function open(key: string) {
    if (!review.isVisible(key)) return
    used.value = true
    current.value = key
    track('quick_view', { feed: options.feed })
  }

  function close() {
    current.value = null
  }

  /** Anterior (-1) o siguiente (+1) en la lista sin ocultos; en un borde no hace nada. */
  function step(delta: number) {
    const index = review.index.value
    if (index === null) return
    const next = index + delta
    if (next >= 0 && next < review.visible.value.length) review.index.value = next
  }

  function setSavedOpen(value: boolean) {
    savedOpen.value = value
  }

  /** Desde la vista rápida: se cierra y se abre la lista de guardados. */
  function showSaved() {
    current.value = null
    saved.show()
  }

  // Al cerrar, la lista queda parada en el último aviso que se miró, no en el primero.
  watch(current, (next, key) => {
    if (next !== null || !key) return
    nextTick(() =>
      document
        .querySelector(`[${options.cardAttribute}="${CSS.escape(key)}"]`)
        ?.scrollIntoView({ block: 'nearest' })
    )
  })
  if (options.resetOn)
    watch(options.resetOn, () => {
      current.value = null
    })

  return {
    ...review,
    current,
    used,
    open,
    close,
    step,
    marks,
    availability,
    savedCount,
    savedOpen,
    setSavedOpen,
    showSaved,
  }
}

export type DirectoryReview<T> = ReturnType<typeof useDirectoryReview<T>>
