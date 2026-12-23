/** Lo que tarda en llegar un bloque que se pide al acercarse. Después manda el lector. */
const HOLD_MS = 3000
/** Al abrir la página falta todavía hidratar y pedir los datos. */
const LANDING_HOLD_MS = 6000
/** Más lejos que esto de su ancla, el lector ya se movió: no se lo devuelve. */
const LANDING_SLACK = 200
const READER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Lleva la página a `target` y la sostiene ahí mientras se acomoda: un bloque que aparece más arriba
 * (la comparación de precios de una vivienda mide dos pantallas) corría la sección recién elegida.
 * Suelta apenas el lector toca algo. Devuelve cómo cortar antes. `find` se consulta cada vez: la
 * sección puede aparecer recién cuando llegan sus datos.
 */
export function holdScrollAt(find: () => HTMLElement | null, ms = HOLD_MS): () => void {
  const place = () => find()?.scrollIntoView({ behavior: 'auto', block: 'start' })
  place()
  if (typeof ResizeObserver === 'undefined') return () => {}
  const observer = new ResizeObserver(place)
  const stop = () => {
    clearTimeout(timer)
    observer.disconnect()
    for (const name of READER_EVENTS) window.removeEventListener(name, stop)
  }
  const timer = setTimeout(stop, ms)
  observer.observe(document.body)
  for (const name of READER_EVENTS) window.addEventListener(name, stop, { passive: true })
  return stop
}

/**
 * Lo mismo para quien ABRE la página en un `#ancla` (un enlace compartido, una recarga): el navegador
 * se ubica antes de que lleguen los bloques tardíos, y «Parecidas» terminaba 70 px corrida o debajo
 * de la barra (medido el 23/12/2026). Si el lector ya se fue de ahí, no hace nada.
 */
export function holdLandingAt(find: () => HTMLElement | null): () => void {
  const target = find()
  const margin = target ? Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0 : 0
  const away = target ? target.getBoundingClientRect().top - margin : window.scrollY
  if (Math.abs(away) > LANDING_SLACK) return () => {}
  return holdScrollAt(find, LANDING_HOLD_MS)
}
