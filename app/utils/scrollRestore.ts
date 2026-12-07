/**
 * «Atrás» vuelve a donde estaba la persona, también cuando la página de destino todavía no tiene
 * dibujado lo que estaba ahí (ver `router.options.ts`).
 *
 * El router de Nuxt repone la posición guardada apenas termina la navegación, y en tres casos eso
 * llega antes que la lista (medido en producción el 7/12/2026, 390 px):
 *  - /venta-viviendas-uruguay era una ruta padre con la ficha como hija: para Nuxt «volver» no
 *    cambiaba de página y daba la navegación por terminada a los 120 ms, con la FICHA todavía en
 *    pantalla. La lista llegó 2 s después y Chrome, con su «scroll anchoring», mantuvo quieto lo
 *    que estaba a la vista y llevó la página de 2.407 a 11.046 px: el pie.
 *  - motos y computadoras, con la respuesta fría: la posición se aplicó sobre una página sin
 *    avisos, más baja que la pantalla, y quedó en 0.
 *
 * Por eso, al volver: el anclaje de Chrome se apaga, se espera a que el documento tenga alto para
 * la posición (con tope), y recién ahí se desplaza. Si la persona toca, scrollea o usa el teclado
 * mientras tanto, se le deja el control.
 */

/*
 * La posición de cada entrada del historial, medida por nosotros. La de vue-router se toma al
 * salir (`window.scrollY`), y con un popup de Vuetify abierto el documento está fijo y `scrollY`
 * vale 0: «Ver ficha» desde la vista rápida guardaba 0 y «atrás» volvía arriba de todo (motos y
 * computadoras, 7/12/2026, cada vez que el popup no había apilado su propia entrada). Ésta se
 * anota en cada `scroll` real, nunca con el documento bloqueado, y se congela desde que empieza
 * una navegación hasta que su scroll quedó puesto: en ese lapso `history.state` ya es la entrada
 * de destino y lo que se ve todavía es la página de antes.
 */
const positions = new Map<string, number>()
let recording = true

function entryKey(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null
  const { position, current } = state as { position?: unknown; current?: unknown }
  return typeof position === 'number' && typeof current === 'string'
    ? `${position}|${current}`
    : null
}

/** Un `scroll` de la página en la entrada `state`; `blocked` si un popup fijó el documento. */
export function recordScroll(state: unknown, top: number, blocked: boolean): void {
  if (!recording || blocked) return
  const key = entryKey(state)
  if (key) positions.set(key, Math.round(top))
}

/** Lo último que se vio en esa entrada, si se vio en este documento. */
export function recordedScroll(state: unknown): number | undefined {
  const key = entryKey(state)
  return key ? positions.get(key) : undefined
}

/*
 * El Atrás que llega sin la posición de vue-router. Ésta se anota al salir sólo si
 * `history.scrollRestoration` vale 'manual', y Nuxt lo deja en 'auto' hasta la SEGUNDA navegación
 * interna (y un popup lo devuelve a 'auto' al cerrarse, `utils/overlayHistory.ts`): «Ver ficha»
 * desde la vista rápida, primera navegación de la visita, guardaba `scroll: null` y «atrás»
 * volvía arriba de todo (motos, computadoras y autos, 7/12/2026, cinco de cinco). Cada `popstate`
 * anota su entrada; si la navegación que sigue termina en ESA entrada, es un traslado del
 * historial aunque vue-router no traiga posición.
 */
let popped: string | null = null

/** Un `popstate` hacia `state`. */
export function notePopstate(state: unknown): void {
  popped = entryKey(state)
}

/** La posición medida de `state` si la navegación en curso llegó ahí por el historial; la consume. */
export function poppedScroll(state: unknown): number | undefined {
  const key = entryKey(state)
  const hit = key !== null && key === popped
  popped = null
  return hit ? positions.get(key) : undefined
}

/** Empieza una navegación a otra página: lo que se scrollee ahora no es de la entrada nueva. */
export function pauseScrollRecording(): void {
  recording = false
}

export function resumeScrollRecording(): void {
  recording = true
}

/** Más que esto es una lista que no va a llegar: se repone lo que se pueda. */
export const SCROLL_RESTORE_WAIT_MS = 4000

/** Hay alto para dejar `top` arriba de la pantalla (con margen de redondeo). */
export function hasRoomFor(top: number, scrollHeight: number, viewportHeight: number): boolean {
  return Math.max(0, scrollHeight - viewportHeight) >= top - 2
}

let settled: Promise<void> = Promise.resolve()
let settle: (() => void) | null = null
/** La última navegación fue «atrás»/«adelante» (o el documento lo trajo el historial). */
let fromHistory: boolean | null = null

/**
 * Se resuelve cuando la última navegación terminó de poner el scroll (enseguida si no hay una en
 * curso). Quien corrige la posición después —el aviso abierto de una lista
 * (`useListReturnAnchor`)— tiene que esperar esto, o el router lo pisa.
 */
export function scrollSettled(): Promise<void> {
  return settled
}

/**
 * La página llegó por el historial: «atrás», «adelante», o un documento recargado o traído de vuelta
 * por el navegador. Un enlace o el menú no lo son.
 */
export function arrivedFromHistory(): boolean {
  if (fromHistory !== null) return fromHistory
  const entry = performance.getEntriesByType?.('navigation')[0] as
    PerformanceNavigationTiming | undefined
  return entry?.type === 'back_forward' || entry?.type === 'reload'
}

/** Una navegación empezó a decidir el scroll; `history` si viene con posición guardada. */
export function beginScrollRestore(history: boolean): void {
  fromHistory = history
  settle?.()
  settled = new Promise(resolve => (settle = resolve))
}

/** Dos cuadros: el del `scrollTo` del router y el de la página ya pintada. */
export function endScrollRestore(): void {
  resumeScrollRecording()
  const done = settle
  settle = null
  if (!done) return
  requestAnimationFrame(() => requestAnimationFrame(() => done()))
}

const INTERACTIONS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

/**
 * Espera a que haya alto para `top`. Devuelve false si la persona tomó el control (no hay que
 * moverla), true en cualquier otro caso (con alto o al vencer el tope).
 */
export function waitForRoom(top: number, maxMs = SCROLL_RESTORE_WAIT_MS): Promise<boolean> {
  const root = document.documentElement
  if (hasRoomFor(top, root.scrollHeight, window.innerHeight)) return Promise.resolve(true)
  return new Promise(resolve => {
    const started = performance.now()
    let frame = 0
    const finish = (restore: boolean) => {
      cancelAnimationFrame(frame)
      for (const type of INTERACTIONS) window.removeEventListener(type, takeOver, true)
      resolve(restore)
    }
    const takeOver = () => finish(false)
    for (const type of INTERACTIONS)
      window.addEventListener(type, takeOver, { capture: true, passive: true })
    const check = () => {
      if (
        hasRoomFor(top, root.scrollHeight, window.innerHeight) ||
        performance.now() - started > maxMs
      )
        finish(true)
      else frame = requestAnimationFrame(check)
    }
    frame = requestAnimationFrame(check)
  })
}

/**
 * El anclaje de Chrome (`overflow-anchor`) apagado mientras se repone la posición: con la lista
 * llegando arriba de lo que se ve, el navegador «compensa» y se lleva la página. Se devuelve al
 * terminar, porque después sí sirve (una foto o un anuncio que carga arriba no mueve la lectura).
 */
export function holdScrollAnchoring(): () => void {
  const style = document.documentElement.style
  const previous = style.overflowAnchor
  style.overflowAnchor = 'none'
  return () => {
    requestAnimationFrame(() => requestAnimationFrame(() => (style.overflowAnchor = previous)))
  }
}
