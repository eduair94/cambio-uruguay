/**
 * La ficha recorre la lista de resultados de la que vino: «Anterior», «Siguiente», «Auto 3 de 120»
 * y «Volver a los resultados» (utils/listingSequence.ts). La lista la escribe el modo repaso del
 * directorio; acá se lee y se escuchan las flechas del teclado, como en la vista rápida.
 */
import {
  LISTING_SEQUENCE_PREFIX,
  isSequenceArrowTarget,
  listingNeighbors,
  parseListingSequence,
  type ListingNeighbors,
  type ListingSequence,
} from '~/utils/listingSequence'

export function writeListingSequence(feed: string, sequence: ListingSequence) {
  try {
    window.sessionStorage.setItem(LISTING_SEQUENCE_PREFIX + feed, JSON.stringify(sequence))
  } catch {
    /* Sin almacenamiento la ficha no ofrece «Siguiente»: nada más. */
  }
}

interface FoundSequence {
  feed: string
  at: number
  neighbors: ListingNeighbors
}

/** El aviso puede venir de más de una lista guardada: manda la que se vio última. */
function readNeighbors(feeds: readonly string[], key: string): FoundSequence | null {
  const found = feeds.flatMap((feed): FoundSequence[] => {
    try {
      const sequence = parseListingSequence(
        window.sessionStorage.getItem(LISTING_SEQUENCE_PREFIX + feed)
      )
      const neighbors = listingNeighbors(sequence, key, Date.now())
      return sequence && neighbors ? [{ feed, at: sequence.at, neighbors }] : []
    } catch {
      return []
    }
  })
  return found.sort((a, b) => b.at - a.at)[0] ?? null
}

/** Donde las flechas ya significan otra cosa: escribir, la galería, pestañas, un diálogo. */
const ARROW_OWNERS =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"], ' +
  '[role="tab"], [role="tablist"], [role="listbox"], [role="menu"], [role="radiogroup"], ' +
  '.dir-gallery, .v-window, .v-slider'

export function useListingNeighbors(options: {
  /** Las listas de las que pudo venir esta ficha. */
  feeds: readonly string[]
  key: () => string
  /** La ruta de la ficha de un aviso. */
  to: (key: string) => string
}) {
  const nuxtApp = useNuxtApp()
  const track = useTrack()
  const found = ref<FoundSequence | null>(null)
  const neighbors = computed(() => found.value?.neighbors ?? null)
  const read = () => {
    found.value = readNeighbors(options.feeds, options.key())
  }
  // Al llegar desde la lista (navegación del cliente) se lee ya, sin que la ficha se mueva; en una
  // carga completa el servidor no la conoce, y se lee al montar para no romper la hidratación.
  if (import.meta.client && !nuxtApp.isHydrating) read()
  onMounted(read)
  watch(() => options.key(), read)

  /** Un paso, de un botón, de una tarjeta o de una flecha del teclado: para medir cuál se usa. */
  function trackStep(direction: 'prev' | 'next', via: 'bar' | 'cards' | 'key') {
    track('listing_sequence', {
      feed: found.value?.feed ?? options.feeds[0],
      direction,
      via,
    })
  }

  function onKeydown(event: KeyboardEvent) {
    const target = event.target instanceof Element ? event.target : null
    const taken =
      !!target?.closest(ARROW_OWNERS) || !!document.querySelector('.v-overlay--active .v-dialog')
    const direction = isSequenceArrowTarget(event, taken)
    if (!direction || !neighbors.value?.[direction]) return
    event.preventDefault()
    trackStep(direction, 'key')
    navigateTo(options.to(neighbors.value[direction]!.key))
  }
  onMounted(() => window.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

  return { neighbors, trackStep }
}
