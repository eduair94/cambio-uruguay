import { computed, onBeforeUnmount, onMounted, readonly, ref, watch } from 'vue'
import { isScrollBlocked } from '~/utils/overlayScroll'
import {
  headerAtRest,
  nextHeaderScroll,
  SITE_HEADER_HEIGHT,
  type HeaderScroll,
} from '~/utils/siteHeader'

// Uno solo para toda la página. El servidor nunca lo cambia: siempre dibuja la barra a la vista.
const hidden = ref(false)

/**
 * Si la barra del sitio está escondida, y dónde empieza la página debajo de ella (0 o 64), para el
 * código que lo necesita. El CSS no usa esto: una barra pegajosa va con `var(--cu-header-offset)`.
 */
export function useSiteHeader() {
  return {
    hidden: readonly(hidden),
    offset: computed(() => (hidden.value ? 0 : SITE_HEADER_HEIGHT)),
  }
}

export interface SiteHeaderAutoHide {
  header: () => HTMLElement | null
  /** Sólo en pantallas chicas: en escritorio sobra alto y la barra es la navegación principal. */
  enabled: () => boolean
  /** Algo la está usando (el menú lateral abierto): queda como está. */
  held: () => boolean
}

/**
 * Esconde la barra del sitio al bajar y la trae al subir. Lo llama el layout, una vez; la regla está
 * en utils/siteHeader.ts.
 *
 * Por qué (dueño, 23/12/2026): en el teléfono la barra del sitio más la de filtros de un directorio
 * tapan 117 px fijos, y al recorrer avisos sólo se usa la segunda.
 *
 * No usa `scroll-behavior="hide"` de Vuetify: reacciona a un píxel, así que parpadea con el temblor
 * del dedo, y no sabe de menús abiertos ni de foco.
 */
export function useSiteHeaderAutoHide({ header, enabled, held }: SiteHeaderAutoHide) {
  let scroll: HeaderScroll = headerAtRest()
  let frame = 0

  /** Un menú abierto está anclado a su botón, y el botón puede estar en una barra que se correría. */
  const busy = () =>
    held() ||
    Boolean(header()?.querySelector(':focus-visible')) ||
    Boolean(document.querySelector('.v-menu.v-overlay--active'))

  function measure() {
    frame = 0
    // Un popup fija el documento y `scrollY` pasa a 0 hasta que se cierra: no es un desplazamiento.
    if (!enabled() || isScrollBlocked()) return
    const next = nextHeaderScroll(scroll, {
      y: window.scrollY,
      page: document.documentElement.scrollHeight,
      viewport: window.innerHeight,
    })
    if (next.hidden !== hidden.value && next.y > SITE_HEADER_HEIGHT && busy())
      next.hidden = hidden.value
    scroll = next
    hidden.value = next.hidden
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(measure)
  }

  function reveal() {
    scroll = { ...scroll, hidden: false, turn: scroll.y }
    hidden.value = false
  }

  watch(enabled, on => {
    if (!on) reveal()
  })
  onMounted(() => {
    const y = window.scrollY
    scroll = { ...headerAtRest(), y, turn: y, page: document.documentElement.scrollHeight }
    window.addEventListener('scroll', schedule, { passive: true })
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule)
    if (frame) cancelAnimationFrame(frame)
    hidden.value = false
  })

  return { hidden: readonly(hidden), reveal }
}
