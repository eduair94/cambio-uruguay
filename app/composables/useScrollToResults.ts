import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { scrollToPageTop } from '~/utils/paginationScroll'

/** Vuetify pone esta clase en <html> mientras un popup fija el documento, y al cerrarlo devuelve
 *  el scroll que había: subir antes de eso no sirve. */
const BLOCKED_CLASS = 'v-overlay-scroll-blocked'

/**
 * Otra búsqueda empieza por su primer resultado: cuando cambia `searchKey` (los filtros y el orden,
 * SIN la página) y el comienzo de la lista quedó arriba de la pantalla, la vista sube a `anchorId`.
 *
 * Por qué (dueño, 22/12/2026): en autos, motos, computadoras, cortadoras, repuestos y equipar, quien
 * filtraba después de bajar quedaba hasta 7.800 px por debajo del comienzo. La URL volvía a la
 * página 1, pero con «Cargar más al bajar» el final de esa página pedía sola la siguiente, y parecía
 * que la lista no había vuelto al principio. Sólo alquileres y ventas subían, cada uno por su lado.
 *
 * No se mueve nada si:
 *  - el comienzo de la lista está a la vista (tocar un filtro con la página recién abierta);
 *  - la búsqueda cambió por «Atrás» o «Adelante»: ahí manda la posición guardada;
 *  - la persona se está yendo a otra página (la ruta cambia antes de desmontar ésta).
 * Con un popup abierto espera a que cierre: los filtros del teléfono pueden aplicarse detrás de él.
 *
 * `useInfiniteFeed` ya la usa: una lista con feed no la llama. Las que filtran en el navegador, sí.
 */
export function useScrollToResults(
  searchKey: () => string,
  anchorId: string | undefined,
  enabled: () => boolean = () => true
) {
  if (import.meta.server) return
  let path = ''
  /** La dirección a la que llegó el último «Atrás» o «Adelante». */
  let poppedHref: string | null = null
  let observer: MutationObserver | null = null
  let frame = 0

  const notePop = () => {
    poppedHref = window.location.href
  }
  function cancel() {
    observer?.disconnect()
    observer = null
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }
  function rise() {
    frame = requestAnimationFrame(() => {
      frame = 0
      const anchor = anchorId ? document.getElementById(anchorId) : null
      const top = anchor ? anchor.getBoundingClientRect().top : -window.scrollY
      if (top < 0) scrollToPageTop(anchorId)
    })
  }
  function whenUnblocked(run: () => void) {
    const root = document.documentElement
    if (!root.classList.contains(BLOCKED_CLASS)) return run()
    observer = new MutationObserver(() => {
      if (root.classList.contains(BLOCKED_CLASS)) return
      observer?.disconnect()
      observer = null
      run()
    })
    observer.observe(root, { attributes: true, attributeFilter: ['class'] })
  }

  watch(searchKey, async () => {
    cancel()
    // Cerrar un popup también es un `popstate`, pero a la dirección ANTERIOR: la búsqueda nueva
    // que viene detrás tiene otra. Si es la misma, la búsqueda llegó por el historial.
    const popped = poppedHref === window.location.href
    poppedHref = null
    if (popped || !path || window.location.pathname !== path || !enabled()) return
    await nextTick()
    whenUnblocked(rise)
  })

  onMounted(() => {
    path = window.location.pathname
    window.addEventListener('popstate', notePop)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('popstate', notePop)
    cancel()
    path = ''
  })
}
