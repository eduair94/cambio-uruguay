import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { currentSection, type ListingSection } from '~/utils/listingSections'

/** Cuánto más abajo del lugar donde cae un salto se considera que la sección ya empezó. */
const READING_SLACK = 24

/**
 * El índice (en `items`) de la sección que se está leyendo, -1 arriba de la primera. La línea de
 * lectura sale del `scroll-margin-top` de cada destino, así un salto siempre marca la sección a la
 * que llevó. Se mide una vez por cuadro y sólo mientras se desplaza.
 */
export function useCurrentSection(items: () => readonly ListingSection[]) {
  const current = ref(-1)
  let frame = 0

  function measure() {
    frame = 0
    const targets = items().map(item => document.getElementById(item.href.slice(1)))
    const first = targets.find(target => target)
    if (!first) return
    const margin = Number.parseFloat(getComputedStyle(first).scrollMarginTop) || 0
    current.value = currentSection(
      targets.map(target => target?.getBoundingClientRect().top ?? null),
      margin + READING_SLACK
    )
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(measure)
  }

  onMounted(() => {
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
  })
  // Una sección que aparece después (los datos llegan en el navegador) corre las demás.
  watch(items, schedule, { flush: 'post' })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    if (frame) cancelAnimationFrame(frame)
  })

  return { current }
}
