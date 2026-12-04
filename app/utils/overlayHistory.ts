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
 * vue-router que la entrada de la página: el router no las distingue, y su `popstate` se detiene
 * acá (escucha en captura) para que ni el router, ni Vuetify, ni `useInfiniteFeed` lo vean como una
 * navegación. La lógica es pura (sin Vue ni Nuxt) para poder probarla en node:
 * `tests/unit/overlayHistory.test.ts`. El pegamento vive en `composables/useOverlayHistory.ts`.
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
  /** `popstate` EN CAPTURA sobre window: corre antes que vue-router, Vuetify y useInfiniteFeed. */
  listen: (handler: (event: PopStateEvent) => void) => void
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

/** Un traslado que el navegador descarta no puede trabar una navegación para siempre. */
export const OVERLAY_POP_TIMEOUT_MS = 800

export function createOverlayHistory(env: OverlayHistoryEnv) {
  const stack: OverlayHandle[] = []
  let base: OverlayBase | null = null
  let here: OverlayBase | null = overlayBaseOf(env.history.state)
  let expected = 0
  let idle: Promise<void> = Promise.resolve()
  let settleIdle: (() => void) | null = null
  let timer: unknown = null
  /** Lo que tenía la entrada de la página antes de apilar; null si no lo estamos sosteniendo. */
  let heldRestoration: ScrollRestoration | null = null
  let releaseTimer: unknown = null

  // Recarga, o documento nuevo, sobre una entrada de popup: no hay nada abierto, es de la página.
  if (overlayMarker(env.history.state))
    env.history.replaceState(withoutOverlayMarker(env.history.state as State), '')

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
    if (!expected) idle = new Promise(resolve => (settleIdle = resolve))
    expected++
    if (timer !== null) env.clearTimeout(timer)
    timer = env.setTimeout(() => settle(true), OVERLAY_POP_TIMEOUT_MS)
  }
  function settle(all = false) {
    expected = all ? 0 : Math.max(0, expected - 1)
    if (expected) return
    if (timer !== null) env.clearTimeout(timer)
    timer = null
    settleIdle?.()
    settleIdle = null
    releaseScroll()
  }
  function closeFrom(index: number, moveHistory: boolean, reason: OverlayCloseReason) {
    const closing = stack.splice(index)
    if (!stack.length) base = null
    if (moveHistory && closing.length) {
      expectPop()
      env.history.go(-closing.length)
    }
    for (const handle of closing.reverse()) handle.close(reason)
    // Con el traslado en curso, lo devuelve `settle` al llegar.
    releaseScroll()
  }

  env.listen(event => {
    if (expected) {
      // Un traslado nuestro: nadie más lo tiene que ver.
      event.stopImmediatePropagation()
      settle()
      return
    }
    const action = overlayPopAction(event.state, base, stack.length, here)
    if (action.kind === 'pass') return
    if (action.kind === 'strip') {
      env.history.replaceState(withoutOverlayMarker(event.state as State), '')
      return
    }
    if (action.kind === 'release') {
      // El router navega; las entradas de los popups quedan adelante y el próximo push las pisa.
      closeFrom(0, false, 'navigation')
      return
    }
    event.stopImmediatePropagation()
    if (action.kind === 'close') closeFrom(action.keep, false, 'back')
    else {
      expectPop()
      env.history.go(-action.by)
    }
  })

  return {
    /** Hay popups en la pila o un traslado en curso: una navegación tiene que esperar. */
    get busy() {
      return stack.length > 0 || expected > 0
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
