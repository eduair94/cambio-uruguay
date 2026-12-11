import type { Ref } from 'vue'

/**
 * Una fila que se desliza de costado (tarjetas del asistente, miniaturas de una galería): si
 * desborda, si queda algo antes o después, y cómo avanzar una pantalla. Con eso cada fila decide
 * cuándo mostrar sus flechas y el desvanecido de los bordes, sin la barra gris del navegador.
 *
 * Se mide cuando la fila aparece, al cambiar de tamaño (ResizeObserver) y cuando la fila avisa que
 * se desplazó (`@scroll.passive="measure"`); si cambia lo que tiene adentro, quien la usa llama a
 * `measure()`.
 */
export function useScrollEdges(track: Ref<HTMLElement | null>) {
  const overflows = ref(false)
  const canPrev = ref(false)
  const canNext = ref(false)

  function measure() {
    const el = track.value
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    overflows.value = max > 4
    canPrev.value = el.scrollLeft > 4
    canNext.value = el.scrollLeft < max - 4
  }

  const reducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const behavior = (): ScrollBehavior => (reducedMotion() ? 'auto' : 'smooth')

  /** Una pantalla por vez; si la fila tiene scroll-snap, cae en el borde de un elemento. */
  function page(direction: 1 | -1) {
    const el = track.value
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: behavior() })
  }

  /** Trae un hijo a la vista sin mover la página de arriba abajo (scrollIntoView sí la movería). */
  function reveal(child: HTMLElement | null | undefined) {
    const el = track.value
    if (!el || !child) return
    const start =
      child.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft
    const end = start + child.offsetWidth
    const pad = 24
    if (start < el.scrollLeft + pad) el.scrollTo({ left: start - pad, behavior: behavior() })
    else if (end > el.scrollLeft + el.clientWidth - pad)
      el.scrollTo({ left: end - el.clientWidth + pad, behavior: behavior() })
  }

  /** Para la fila con `.cu-edge-fade`: desvanece sólo el borde que tiene algo más allá. */
  const edgeFade = computed(() => ({
    '--cu-edge-fade-start': canPrev.value ? '40px' : '0px',
    '--cu-edge-fade-end': canNext.value ? '40px' : '0px',
  }))

  // La fila puede aparecer después del montaje (un v-if que espera las fotos): se observa cuando
  // existe, y se suelta cuando deja de existir.
  watch(
    track,
    (el, _old, onCleanup) => {
      if (!el) return
      measure()
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(measure)
      observer.observe(el)
      onCleanup(() => observer.disconnect())
    },
    { flush: 'post' }
  )

  return { overflows, canPrev, canNext, measure, page, reveal, edgeFade }
}
