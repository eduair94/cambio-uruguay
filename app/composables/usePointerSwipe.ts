import { swipeAxis, swipeOutcome } from '~/utils/swipeGesture'

/**
 * Un deslizamiento horizontal sobre `target` con eventos de puntero (dedo, lápiz o mouse), con la
 * cuenta de `utils/swipeGesture.ts`. El elemento lleva `touch-action: pan-y`: el navegador se
 * queda con el scroll vertical y este composable sólo toma el gesto cuando el eje es horizontal.
 *
 * - `onMove(dx)` mientras arrastra de costado, para que lo que se arrastra siga al dedo.
 * - `onEnd(outcome, dx)` al soltar: -1 izquierda, 1 derecha, 0 no alcanzó.
 * - `onTap()` si soltó sin moverse: un toque, no un gesto.
 * - `canStart(event)` en false deja pasar ese gesto entero (otro elemento lo usa).
 */
export interface PointerSwipeOptions {
  onMove?: (dx: number) => void
  onEnd: (outcome: -1 | 0 | 1, dx: number) => void
  onTap?: (event: PointerEvent) => void
  canStart?: (event: PointerEvent) => boolean
  /** Lo que hace falta arrastrar para que cuente (px). */
  commitPx?: () => number
  /** Apagado, no escucha nada (otro modo de la vista). */
  enabled?: () => boolean
}

export function usePointerSwipe(target: Ref<HTMLElement | null>, options: PointerSwipeOptions) {
  const dragging = ref(false)
  let start: { x: number; y: number; t: number; id: number } | null = null
  let axis: 'x' | 'y' | null = null
  let dx = 0

  function reset() {
    start = null
    axis = null
    dx = 0
    dragging.value = false
  }

  function onDown(event: PointerEvent) {
    if (options.enabled && !options.enabled()) return
    // Sólo el botón principal; el del medio o el derecho son otra cosa.
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (options.canStart && !options.canStart(event)) return
    start = { x: event.clientX, y: event.clientY, t: event.timeStamp, id: event.pointerId }
    axis = null
    dx = 0
  }

  function onMove(event: PointerEvent) {
    if (!start || event.pointerId !== start.id) return
    const moveX = event.clientX - start.x
    const moveY = event.clientY - start.y
    if (axis === null) {
      axis = swipeAxis(moveX, moveY)
      if (axis === 'y') {
        // Es scroll: el gesto entero queda para el navegador.
        reset()
        return
      }
      if (axis === 'x') {
        dragging.value = true
        try {
          target.value?.setPointerCapture(event.pointerId)
        } catch {
          // Un puntero que ya se soltó no se puede capturar: el gesto sigue igual.
        }
      }
    }
    if (axis !== 'x') return
    dx = moveX
    options.onMove?.(dx)
  }

  function onUp(event: PointerEvent) {
    if (!start || event.pointerId !== start.id) return
    const began = start
    const wasDrag = axis === 'x'
    const finalDx = dx
    reset()
    if (!wasDrag) {
      if (Math.abs(event.clientX - began.x) < 8 && Math.abs(event.clientY - began.y) < 8)
        options.onTap?.(event)
      return
    }
    options.onEnd(swipeOutcome(finalDx, event.timeStamp - began.t, options.commitPx?.()), finalDx)
  }

  function onCancel(event: PointerEvent) {
    if (!start || event.pointerId !== start.id) return
    const wasDrag = axis === 'x'
    reset()
    if (wasDrag) options.onEnd(0, 0)
  }

  /** Un arrastre de verdad no termina en un clic sobre lo que quedó debajo del dedo. */
  let swallowClick = false
  function onClickCapture(event: MouseEvent) {
    if (!swallowClick) return
    swallowClick = false
    event.preventDefault()
    event.stopPropagation()
  }
  watch(dragging, (now, was) => {
    if (was && !now) {
      swallowClick = true
      setTimeout(() => (swallowClick = false), 0)
    }
  })

  watch(
    target,
    (el, previous) => {
      previous?.removeEventListener('pointerdown', onDown)
      previous?.removeEventListener('pointermove', onMove)
      previous?.removeEventListener('pointerup', onUp)
      previous?.removeEventListener('pointercancel', onCancel)
      previous?.removeEventListener('click', onClickCapture, true)
      if (!el) return
      el.addEventListener('pointerdown', onDown)
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerup', onUp)
      el.addEventListener('pointercancel', onCancel)
      el.addEventListener('click', onClickCapture, true)
    },
    { immediate: true }
  )
  onBeforeUnmount(() => {
    const el = target.value
    if (!el) return
    el.removeEventListener('pointerdown', onDown)
    el.removeEventListener('pointermove', onMove)
    el.removeEventListener('pointerup', onUp)
    el.removeEventListener('pointercancel', onCancel)
    el.removeEventListener('click', onClickCapture, true)
  })

  return { dragging: readonly(dragging) }
}
