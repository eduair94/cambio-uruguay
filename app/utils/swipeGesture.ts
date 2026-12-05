/**
 * Cuándo un arrastre con el dedo (o el mouse) es un deslizamiento y hacia dónde: la cuenta que
 * comparten el modo repaso de la vista rápida (deslizar el texto pasa de aviso) y la vista de
 * cartas (arrastrar la carta guarda u oculta). Ver docs/app/MODO_REPASO.md.
 *
 * Dos reglas medidas contra lo que se siente en un teléfono:
 * - El eje se decide una sola vez, a los 10 px: un desplazamiento vertical que se tuerce un poco
 *   sigue siendo scroll, nunca cambia de aviso.
 * - Cuenta como deslizamiento pasar los 80 px o un golpe rápido (≥ 0,6 px/ms) de al menos 30 px:
 *   sin el golpe, un deslizamiento corto y decidido rebotaba.
 */

export const SWIPE_LOCK_PX = 10
export const SWIPE_COMMIT_PX = 80
/** La carta pide más: soltarla guarda u oculta, y un arrastre a medias no tiene que decidir. */
export const SWIPE_CARD_COMMIT_PX = 110
export const SWIPE_FLICK_SPEED = 0.6
export const SWIPE_FLICK_MIN_PX = 30

export type SwipeAxis = 'x' | 'y'

/** El eje del gesto, o null mientras se movió menos de lo que hace falta para decidir. */
export function swipeAxis(dx: number, dy: number, lockPx = SWIPE_LOCK_PX): SwipeAxis | null {
  if (Math.abs(dx) < lockPx && Math.abs(dy) < lockPx) return null
  return Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
}

/**
 * -1 = hacia la izquierda, 1 = hacia la derecha, 0 = no alcanzó (vuelve a su lugar).
 * `ms` es lo que duró el gesto, desde que tocó hasta que soltó.
 */
export function swipeOutcome(dx: number, ms: number, commitPx = SWIPE_COMMIT_PX): -1 | 0 | 1 {
  const distance = Math.abs(dx)
  const speed = distance / Math.max(ms, 1)
  const committed =
    distance >= commitPx || (distance >= SWIPE_FLICK_MIN_PX && speed >= SWIPE_FLICK_SPEED)
  if (!committed) return 0
  return dx < 0 ? -1 : 1
}

/**
 * ¿El gesto empezó sobre algo que se desliza de costado por su cuenta (una tabla ancha, una tira
 * de chips)? Ahí el dedo es de ese elemento, no del cambio de aviso.
 */
export function startsInHorizontalScroller(target: Element | null, root: Element): boolean {
  for (let node = target; node && node !== root; node = node.parentElement) {
    if (node.closest('input, textarea, select, [role="slider"], [data-no-swipe]')) return true
    if (node.scrollWidth > node.clientWidth + 1) {
      const overflow = getComputedStyle(node).overflowX
      if (overflow === 'auto' || overflow === 'scroll') return true
    }
  }
  return false
}
