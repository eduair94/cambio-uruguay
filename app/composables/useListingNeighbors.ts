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

function readNeighbors(feed: string, key: string): ListingNeighbors | null {
  try {
    const raw = window.sessionStorage.getItem(LISTING_SEQUENCE_PREFIX + feed)
    return listingNeighbors(parseListingSequence(raw), key, Date.now())
  } catch {
    return null
  }
}

/** Donde las flechas ya significan otra cosa: escribir, la galería, pestañas, un diálogo. */
const ARROW_OWNERS =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="slider"], ' +
  '[role="tab"], [role="tablist"], [role="listbox"], [role="menu"], [role="radiogroup"], ' +
  '.dir-gallery, .v-window, .v-slider'

export function useListingNeighbors(options: {
  feed: string
  key: () => string
  /** La ruta de la ficha de un aviso. */
  to: (key: string) => string
}) {
  const nuxtApp = useNuxtApp()
  const track = useTrack()
  const neighbors = ref<ListingNeighbors | null>(null)
  const read = () => {
    neighbors.value = readNeighbors(options.feed, options.key())
  }
  // Al llegar desde la lista (navegación del cliente) se lee ya, sin que la ficha se mueva; en una
  // carga completa el servidor no la conoce, y se lee al montar para no romper la hidratación.
  if (import.meta.client && !nuxtApp.isHydrating) read()
  onMounted(read)
  watch(() => options.key(), read)

  /** Un paso, de un botón, de una tarjeta o de una flecha del teclado: para medir cuál se usa. */
  function trackStep(direction: 'prev' | 'next', via: 'bar' | 'cards' | 'key') {
    track('listing_sequence', { feed: options.feed, direction, via })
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
