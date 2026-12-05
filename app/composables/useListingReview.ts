import type { ListingMark } from '~/utils/listingMarks'

/**
 * Lo que hace la lista cuando alguien repasa avisos en la vista rápida (docs/app/MODO_REPASO.md):
 * ocultar un aviso, guardarlo desde la vista de cartas, deshacer lo último y saber cuándo se
 * terminó lo cargado. La vista rápida sólo avisa (components/directory/QuickView.vue); cada página
 * pone su lista, sus guardados y su lista de ocultos.
 *
 * El aviso abierto se sigue por su CLAVE, como ya hacía alquileres: al ocultar uno, la lista se
 * achica y la misma posición pasaría a ser otro aviso sin avisar.
 */
export interface ListingReviewOptions<T> {
  /** El directorio, para medir: 'alquileres', 'autos'. */
  feed: string
  /** La lista que se ve, ya sin los ocultos. */
  items: () => readonly T[]
  keyOf: (item: T) => string
  /** La clave del aviso abierto en la vista rápida; null cerrada. */
  current: Ref<string | null>
  hidden: ReturnType<typeof useListingMarks>
  snapshot: (item: T) => Omit<ListingMark, 'at'>
  isSaved: (key: string) => boolean
  /** false si no se pudo (el tope de guardados): la página ya le explicó por qué. */
  setSaved: (item: T, saved: boolean) => boolean
}

export function useListingReview<T>(options: ListingReviewOptions<T>) {
  const { current } = options
  const track = useTrack()
  const undo = useUndo()
  const { t } = useI18n({
    useScope: 'local',
    messages: {
      es: { hidden: 'Aviso oculto. No vuelve a aparecer en esta lista.' },
      en: { hidden: 'Listing hidden. It will not show up in this list again.' },
      pt: { hidden: 'Anúncio oculto. Não volta a aparecer nesta lista.' },
    },
  })

  /** Se repasó hasta el último aviso cargado: la vista rápida muestra cómo seguir. */
  const ended = ref(false)
  /** Lo último que se puede deshacer, con cómo deshacerlo. */
  const last = shallowRef<{ kind: 'hide' | 'save'; revert: () => void } | null>(null)
  const canUndo = computed(() => last.value !== null)

  // Pasar de aviso, o cerrar, deja atrás el final.
  watch(current, () => (ended.value = false), { flush: 'sync' })

  const find = (key: string | null) => {
    if (key === null) return null
    const list = options.items()
    const index = list.findIndex(item => options.keyOf(item) === key)
    return index < 0 ? null : { list, index, item: list[index]! }
  }

  /** Después de decidir sobre un aviso: el siguiente, o el final si era el último. */
  function advance(from: { list: readonly T[]; index: number }, removed: boolean) {
    const next = from.list[from.index + 1]
    if (next) {
      current.value = options.keyOf(next)
      return
    }
    const previous = from.list[from.index - 1]
    // El último: queda dibujado el anterior (o el mismo, si sigue en la lista) con el final arriba.
    if (removed) current.value = previous ? options.keyOf(previous) : null
    if (current.value !== null) ended.value = true
  }

  function hide() {
    const found = find(current.value)
    if (!found) return
    const key = options.keyOf(found.item)
    const before = [...options.hidden.items.value]
    options.hidden.add(options.snapshot(found.item))
    track('review_hide', { feed: options.feed })
    const revert = () => {
      options.hidden.restore(before)
      // Con la vista rápida abierta vuelve a ese aviso; cerrada, el aviso sólo vuelve a la lista.
      if (current.value !== null) current.value = key
      if (last.value?.revert === revert) last.value = null
    }
    last.value = { kind: 'hide', revert }
    undo.offer({ text: t('hidden'), undo: revert })
    advance(found, true)
  }

  /** `advance`: desde la vista de cartas guarda (sin sacar) y pasa al siguiente. */
  function save(advanceAfter: boolean) {
    const found = find(current.value)
    if (!found) return
    const key = options.keyOf(found.item)
    const was = options.isSaved(key)
    if (!advanceAfter) {
      if (!options.setSaved(found.item, !was)) return
      track('review_save', { feed: options.feed, layout: 'detail', saved: !was })
      return
    }
    if (!was && !options.setSaved(found.item, true)) return
    track('review_save', { feed: options.feed, layout: 'cards', saved: true })
    const revert = () => {
      if (!was) options.setSaved(found.item, false)
      // Con la vista rápida abierta vuelve a ese aviso; cerrada, el aviso sólo vuelve a la lista.
      if (current.value !== null) current.value = key
      if (last.value?.revert === revert) last.value = null
    }
    last.value = { kind: 'save', revert }
    advance(found, false)
  }

  function undoLast() {
    const step = last.value
    if (!step) return
    last.value = null
    // Ocultar dejó su aviso con «Deshacer» abajo: se cierra con el mismo deshacer.
    if (step.kind === 'hide' && undo.canUndo.value) undo.undo()
    else step.revert()
    track('review_undo', { feed: options.feed, kind: step.kind })
  }

  return { ended: readonly(ended), canUndo, hide, save, undoLast, undo }
}
