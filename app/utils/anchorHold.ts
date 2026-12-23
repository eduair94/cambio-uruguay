/** Lo que tarda en llegar un bloque que se pide al acercarse. Después manda el lector. */
const HOLD_MS = 3000
const READER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Lleva la página a `target` y la sostiene ahí mientras se acomoda: un bloque que aparece más arriba
 * (la comparación de precios de una vivienda mide dos pantallas) corría la sección recién elegida.
 * Suelta apenas el lector toca algo. Devuelve cómo cortar antes.
 */
export function holdScrollAt(target: HTMLElement): () => void {
  const place = () => target.scrollIntoView({ behavior: 'auto', block: 'start' })
  place()
  if (typeof ResizeObserver === 'undefined') return () => {}
  const observer = new ResizeObserver(place)
  const stop = () => {
    clearTimeout(timer)
    observer.disconnect()
    for (const name of READER_EVENTS) window.removeEventListener(name, stop)
  }
  const timer = setTimeout(stop, HOLD_MS)
  observer.observe(document.body)
  for (const name of READER_EVENTS) window.addEventListener(name, stop, { passive: true })
  return stop
}
