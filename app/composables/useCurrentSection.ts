import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { currentSection, type ListingSection } from '~/utils/listingSections'

/** Cuánto más abajo del lugar donde cae un salto se considera que la sección ya empezó. */
const READING_SLACK = 24

/**
 * El índice (en `items`) de la sección que se está leyendo, -1 arriba de la primera. La línea de
 * lectura sale del `scroll-margin-top` de cada destino, así un salto siempre marca la sección a la
 * que llevó. Se mide una vez por cuadro, al desplazar y cuando la página cambia de alto (un bloque que
 * llega tarde corre las secciones sin que nadie desplace).
 *
 * `aim(i)` marca ya la sección elegida y deja de medir hasta `release()`: sin eso, dos toques rápidos
 * en «siguiente» llevaban los dos a la misma.
 */
export function useCurrentSection(items: () => readonly ListingSection[]) {
  const current = ref(-1)
  let frame = 0
  let aimed = false
  let observer: ResizeObserver | null = null

  function measure() {
    frame = 0
    if (aimed) return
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

  function aim(index: number) {
    aimed = true
    current.value = index
  }
  function release() {
    aimed = false
    schedule()
  }

  onMounted(() => {
    schedule()
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(schedule)
      observer.observe(document.body)
    }
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
  })
  // Una sección que aparece después (los datos llegan en el navegador) corre las demás.
  watch(items, schedule, { flush: 'post' })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    observer?.disconnect()
    if (frame) cancelAnimationFrame(frame)
  })

  return { current, aim, release }
}
