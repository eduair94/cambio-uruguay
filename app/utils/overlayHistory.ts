/**
 * Popups (diálogos, cajones, visores, vista rápida) como entradas del historial del navegador:
 * Atrás cierra el de más arriba en vez de salir de la página, y cerrarlo a mano consume su entrada.
 *
 * Por qué no alcanza el `closeOnBack` de Vuetify (medido en producción el 4/12/2026: con ocho
 * paneles distintos abiertos, Atrás llevó a la página anterior en los ocho):
 *  - sólo actúa ante una navegación DEL ROUTER. Quien llega de Google no tiene ninguna entrada del
 *    sitio detrás: el navegador cambia de documento y no hay nada que interceptar;
 *  - ignora el `popstate` que vuelve a una entrada `replaced: true`, y la de aterrizaje lo es.
 *
 * Una pila, una entrada por popup abierto, todas con la MISMA URL y la misma `position` de
 * vue-router que la entrada de la página.
 *
 * EL ROUTER NO TIENE QUE VER ESOS TRASLADOS, y no alcanza con escuchar `popstate` «en captura»
 * para adelantársele: medido en Chrome 158 con el router de producción, los oyentes de `window`
 * corren en el orden en que se registraron, y el de vue-router se registra primero. El router leía
 * el cierre de un popup como una navegación a la misma dirección, y esa navegación CANCELABA la que
 * venía detrás (aplicar filtros, abrir una búsqueda guardada, «Ver ficha»): la búsqueda nueva se
 * perdía sin error. Por eso, mientras haya popups, el router queda en pausa con su propia llave
 * (`RouterHistory.pauseListeners`, la que usa su `go(delta, false)`): el próximo `popstate` no es
 * una navegación para él. La pausa se vuelve a armar después de cada traslado mientras quede algo
 * abierto, y si se llevó puesto un traslado que sí era del router (un salto del menú del historial
 * con un popup abierto), se le pide que se ponga al día (`syncRouter`).
 *
 * La lógica es pura (sin Vue ni Nuxt) para poder probarla en node con un navegador de mentira que
 * respeta ese orden: `tests/unit/overlayHistory.test.ts`. El pegamento vive en
 * `composables/useOverlayHistory.ts`.
 */
export const OVERLAY_STATE_KEY = 'cuOverlay'

type State = Record<string, unknown> | null

/** La entrada de vue-router sobre la que se apilan los popups. */
export interface OverlayBase {
  current: string
  position: number
}

export function overlayBaseOf(state: unknown): OverlayBase | null {
  if (!state || typeof state !== 'object') return null
  const { current, position } = state as { current?: unknown; position?: unknown }
  return typeof current === 'string' && typeof position === 'number' ? { current, position } : null
}

/** Profundidad del popup que representa una entrada; 0 si es una entrada común. */
export function overlayMarker(state: unknown): number {
  const value = state && typeof state === 'object' ? (state as State)![OVERLAY_STATE_KEY] : 0
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0
}

/** En 0 y no borrada: vue-router mezcla su copia del estado y la volvería a escribir. */
export function withoutOverlayMarker(state: State): State {
  return state && typeof state === 'object' ? { ...state, [OVERLAY_STATE_KEY]: 0 } : state
}

const sameBase = (a: OverlayBase | null, b: OverlayBase | null) =>
  !!a && !!b && a.current === b.current && a.position === b.position

export type OverlayPop =
  /** No es nuestro: el router y Vuetify siguen como siempre. */
  | { kind: 'pass' }
  /** Atrás dentro de la pila: se cierra lo que está por encima de `keep`. */
  | { kind: 'close'; keep: number }
  /** Adelante hacia popups que ya se cerraron en esta página: se vuelve sin abrir nada. */
  | { kind: 'rewind'; by: number }
  /** Salto fuera de la página (menú del historial, `router.back()`): la pila se olvida. */
  | { kind: 'release' }
  /** Entrada vieja de otra visita: pasa a ser una entrada común. */
  | { kind: 'strip' }

export function overlayPopAction(
  state: unknown,
  base: OverlayBase | null,
  depth: number,
  here: OverlayBase | null
): OverlayPop {
  const marker = overlayMarker(state)
  const own = overlayBaseOf(state)
  if (depth && base) {
    if (!sameBase(own, base)) return { kind: 'release' }
    return marker > depth ? { kind: 'rewind', by: marker - depth } : { kind: 'close', keep: marker }
  }
  if (!marker) return { kind: 'pass' }
  return sameBase(own, here) ? { kind: 'rewind', by: marker } : { kind: 'strip' }
}

export interface OverlayHistoryEnv {
  history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'go' | 'scrollRestoration'>
  /**
   * `popstate` sobre window. No se asume que corra antes ni después que el del router, y no se le
   * corta el paso a nadie: el router tiene que recibirlo para gastar su pausa.
   */
  listen: (handler: (event: PopStateEvent) => void) => void
  /** El próximo `popstate` no es una navegación para el router (`pauseListeners`). */
  pauseRouter: () => void
  /** El router se perdió un traslado que era suyo: que resuelva la dirección actual. */
  syncRouter: () => void
  /** Chrome saltea con Atrás las entradas que una página agrega sin un gesto de la persona. */
  userActive: () => boolean
  setTimeout: (fn: () => void, ms: number) => unknown
  clearTimeout: (id: unknown) => void
}

/**
 * Por qué se cierra: `back` es el Atrás de la persona (el popup devuelve el foco como con la
 * cruz), `navigation` es que la página se va (un enlace, una búsqueda aplicada, «Ver ficha», un
 * salto del historial: devolver el foco a algo que se está yendo no sirve) y `manual` es la cruz,
 * Esc o el código del propio popup cerrando uno que tenía encima.
 */
export type OverlayCloseReason = 'back' | 'navigation' | 'manual'

export interface OverlayHandle {
  close: (reason: OverlayCloseReason) => void
}

/**
 * Un traslado que el navegador descarta no puede trabar una navegación para siempre. El límite es
 * para ESE caso raro, no un presupuesto de velocidad: si vence con el `popstate` todavía en camino,
 * la navegación sale antes y el traslado, al llegar, la deshace (el filtro recién aplicado se
 * perdía sin error). Con 800 ms pasaba de verdad: 828 ms medidos en producción el 22/12/2026,
 * filtrando desde el mapa a pantalla completa en una página ocupada. Mientras tanto no se ve nada
 * raro: el popup ya se cerró y la lista muestra su velo recién al navegar.
 */
export const OVERLAY_POP_TIMEOUT_MS = 5000

export function createOverlayHistory(env: OverlayHistoryEnv) {
  const stack: OverlayHandle[] = []
  let base: OverlayBase | null = null
  let here: OverlayBase | null = overlayBaseOf(env.history.state)
  /** Traslados nuestros (`history.go`) que todavía no llegaron como `popstate`. */
  let expected = 0
  /** Llegaron, pero quien espera (`idle`) todavía no fue avisado: ver `settle`. */
  let settling = false
  let settleTurn = 0
  let idle: Promise<void> = Promise.resolve()
  let settleIdle: (() => void) | null = null
  let timer: unknown = null
  /** El router está en pausa para el próximo `popstate` y todavía no llegó ninguno. */
  let armed = false
  /** Lo que tenía la entrada de la página antes de apilar; null si no lo estamos sosteniendo. */
  let heldRestoration: ScrollRestoration | null = null
  let releaseTimer: unknown = null

  // Recarga, o documento nuevo, sobre una entrada de popup: no hay nada abierto, es de la página.
  if (overlayMarker(env.history.state))
    env.history.replaceState(withoutOverlayMarker(env.history.state as State), '')

  function arm() {
    armed = true
    env.pauseRouter()
  }
  /**
   * Queda algo abierto, u otro traslado nuestro en camino (cerrar el cajón de filtros y retirar la
   * entrada del mapa a pantalla completa en el mismo paso): el siguiente tampoco es del router. La
   * pausa vale por UN `popstate`, no por los que se pidieron. Dos veces a propósito. La
   * pausa se gasta cuando el oyente DEL ROUTER recibe el `popstate`; si un navegador nos entrega
   * el evento antes que a él, la de ahora se gasta en este mismo evento y vale la del turno
   * siguiente.
   */
  function rearm() {
    const pending = () => stack.length > 0 || expected > 0
    if (!pending()) return
    arm()
    env.setTimeout(() => {
      if (pending()) arm()
    }, 0)
  }

  /*
   * Volver a la entrada de la página es un traslado DEL NAVEGADOR, y con `scrollRestoration`
   * en 'auto' (Nuxt lo deja así hasta la primera navegación interna) el navegador repone el scroll
   * que la página tenía al abrir el popup. Con un popup que no traba el scroll —el detalle del mapa
   * en el celular, que se cierra solo al salir de la vista— eso devolvía a la persona al mapa.
   * El modo se guarda POR ENTRADA y se lee al volver a ella, después del `popstate`: se pone en
   * 'manual' sobre la entrada de la página antes de apilar y se devuelve un turno después de
   * haber vuelto, nunca en el mismo `popstate` (el navegador todavía no restauró).
   */
  function holdScroll() {
    if (releaseTimer !== null) {
      env.clearTimeout(releaseTimer)
      releaseTimer = null
    }
    if (heldRestoration !== null) return
    try {
      heldRestoration = env.history.scrollRestoration
      env.history.scrollRestoration = 'manual'
    } catch {
      heldRestoration = null
    }
  }
  function releaseScroll() {
    if (heldRestoration === null || releaseTimer !== null || stack.length || expected) return
    releaseTimer = env.setTimeout(() => {
      releaseTimer = null
      if (heldRestoration === null || stack.length || expected) return
      const previous = heldRestoration
      heldRestoration = null
      try {
        env.history.scrollRestoration = previous
      } catch {
        // Sin el setter el navegador hace lo de siempre.
      }
    }, 0)
  }

  function expectPop() {
    if (!expected && !settling) idle = new Promise(resolve => (settleIdle = resolve))
    expected++
    if (timer !== null) env.clearTimeout(timer)
    timer = env.setTimeout(() => settle(true), OVERLAY_POP_TIMEOUT_MS)
  }
  function settle(all = false) {
    expected = all ? 0 : Math.max(0, expected - 1)
    if (expected) return
    if (timer !== null) env.clearTimeout(timer)
    timer = null
    releaseScroll()
    /*
     * Quien espera (una navegación del router, o el popup siguiente) sigue DOS turnos después del
     * `popstate`, no en el mismo. Cada overlay de Vuetify con `closeOnBack` anota ese `popstate`
     * y lo olvida un turno después; si el router retomara antes, uno de ellos que estuviera
     * abierto encima abortaría la navegación creyendo que fue un Atrás.
     */
    settling = true
    const turn = ++settleTurn
    env.setTimeout(() => {
      env.setTimeout(() => {
        // Otro traslado empezó (o terminó) mientras tanto: avisa el último en llegar.
        if (expected || turn !== settleTurn) return
        settling = false
        settleIdle?.()
        settleIdle = null
      }, 0)
    }, 0)
  }
  function closeFrom(index: number, moveHistory: boolean, reason: OverlayCloseReason) {
    const closing = stack.splice(index)
    if (!stack.length) base = null
    if (moveHistory && closing.length) {
      expectPop()
      arm()
      env.history.go(-closing.length)
    }
    for (const handle of closing.reverse()) handle.close(reason)
    // Con el traslado en curso, lo devuelve `settle` al llegar.
    releaseScroll()
  }

  env.listen(event => {
    const routerPaused = armed
    armed = false
    if (expected) {
      // Un traslado nuestro: el router lo recibió en pausa.
      settle()
      rearm()
      return
    }
    const action = overlayPopAction(event.state, base, stack.length, here)
    if (action.kind === 'pass' || action.kind === 'strip' || action.kind === 'release') {
      if (action.kind === 'strip')
        env.history.replaceState(withoutOverlayMarker(event.state as State), '')
      // Las entradas de los popups quedan adelante y el próximo push las pisa.
      if (action.kind === 'release') closeFrom(0, false, 'navigation')
      // Era un traslado del router y lo agarró en pausa: sin esto la dirección cambia y la página no.
      if (routerPaused) env.syncRouter()
      return
    }
    if (action.kind === 'close') {
      closeFrom(action.keep, false, 'back')
      rearm()
    } else {
      expectPop()
      arm()
      env.history.go(-action.by)
    }
  })

  return {
    /** Hay popups en la pila o un traslado en curso: una navegación tiene que esperar. */
    get busy() {
      return stack.length > 0 || expected > 0 || settling
    },
    get depth() {
      return stack.length
    },
    /** Apila la entrada, después de cualquier traslado pendiente (cerrar uno y abrir otro). */
    async open(handle: OverlayHandle, stillWanted: () => boolean): Promise<boolean> {
      await idle
      if (!stillWanted() || stack.includes(handle) || !env.userActive()) return false
      const state = env.history.state as State
      const own = overlayBaseOf(state)
      if (!own || (stack.length && !sameBase(own, base))) return false
      // Sobre la entrada de la página, antes de dejarla: el modo viaja con cada entrada.
      if (!stack.length) holdScroll()
      try {
        // Sin URL y con el estado anterior entero: `position`, `current` y el punto de referencia
        // de alquileres (`cuRentalRef`) tienen que seguir ahí.
        env.history.pushState({ ...state, [OVERLAY_STATE_KEY]: stack.length + 1 }, '')
      } catch {
        releaseScroll()
        return false
      }
      if (!stack.length) base = own
      stack.push(handle)
      arm()
      return true
    },
    /** Cerrado a mano (cruz, Esc, fondo, código): consume su entrada y la de lo que tenga encima. */
    close(handle: OverlayHandle) {
      const index = stack.indexOf(handle)
      if (index >= 0) closeFrom(index, true, 'manual')
    },
    /** Antes de una navegación del router: salen las entradas y recién ahí se sigue. */
    unwind(): Promise<void> {
      if (stack.length) closeFrom(0, true, 'navigation')
      return idle
    },
    /** `router.afterEach`: la entrada de la página en la que quedamos. */
    arrived() {
      here = overlayBaseOf(env.history.state)
    },
  }
}

export type OverlayHistory = ReturnType<typeof createOverlayHistory>
