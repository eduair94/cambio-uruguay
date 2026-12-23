import { describe, expect, it } from 'vitest'
import {
  OVERLAY_POP_TIMEOUT_MS,
  OVERLAY_STATE_KEY,
  createOverlayHistory,
  overlayPopAction,
  type OverlayHandle,
} from '../../utils/overlayHistory'

/**
 * Atrás cierra el popup de arriba y cerrarlo a mano consume su entrada (utils/overlayHistory.ts).
 *
 * Un historial en memoria con las reglas del navegador (`pushState` corta lo que hay adelante,
 * `go` es asíncrono y avisa con `popstate`) Y UN ROUTER DE MENTIRA con las de vue-router: escucha
 * `popstate`, toma cada uno como una navegación salvo que esté en pausa para la dirección de la
 * que sale (`pauseListeners`), y la pausa se gasta al recibir el evento. Por defecto el router
 * escucha ANTES que nosotros, que es lo medido en Chrome con el router de producción; la primera
 * versión de este navegador de mentira suponía lo contrario y por eso 18 tests en verde convivían
 * con una búsqueda que se perdía al aplicar filtros.
 */
type State = Record<string, unknown> | null

function fakeBrowser(
  first: State,
  order: 'router-first' | 'ours-first' = 'router-first',
  firstUrl = '/alquileres-uruguay'
) {
  const entries: { state: State; url: string }[] = [{ state: first, url: firstUrl }]
  let index = 0
  let ours: ((event: PopStateEvent) => void) | null = null
  /** Los `popstate` que el router tomó como una navegación suya. */
  const seenByRouter: State[] = []
  let routerLocation = entries[0]!.url
  let pausedFrom: string | null = null
  let syncs = 0
  const pending: (() => void)[] = []
  const timers: { fn: () => void; ms: number; id: number }[] = []
  let userActive = true
  let timerId = 0

  const routerListener = (event: PopStateEvent) => {
    const from = routerLocation
    routerLocation = entries[index]!.url
    if (pausedFrom !== null && pausedFrom === from) {
      pausedFrom = null
      return
    }
    seenByRouter.push(event.state as State)
  }
  const dispatch = () => {
    const event = { state: entries[index]!.state } as unknown as PopStateEvent
    const listeners = [routerListener, (e: PopStateEvent) => ours?.(e)]
    for (const listener of order === 'router-first' ? listeners : listeners.reverse())
      listener(event)
  }
  const history = {
    scrollRestoration: 'auto' as ScrollRestoration,
    get state() {
      return entries[index]!.state
    },
    pushState(state: State, _unused: string, url?: string) {
      entries.splice(index + 1)
      entries.push({ state, url: url ?? entries[index]!.url })
      index++
    },
    replaceState(state: State) {
      entries[index] = { state, url: entries[index]!.url }
    },
    go(delta: number) {
      pending.push(() => {
        const next = index + delta
        if (next < 0 || next >= entries.length) return
        index = next
        dispatch()
      })
    },
  }
  const runZeroTimers = () => {
    const due = timers.filter(timer => timer.ms === 0)
    for (const timer of due) {
      timers.splice(timers.indexOf(timer), 1)
      timer.fn()
    }
    return due.length
  }
  return {
    get states() {
      return entries.map(entry => entry.state)
    },
    seenByRouter,
    timers,
    get index() {
      return index
    },
    get url() {
      return entries[index]!.url
    },
    get routerPaused() {
      return pausedFrom !== null
    },
    get syncs() {
      return syncs
    },
    history,
    /** Otra página del sitio por navegación del router: entrada nueva, otra dirección. */
    routerPush(url: string, position: number) {
      history.pushState({ ...page(position), current: url }, '', url)
      routerLocation = url
    },
    /** Un turno (`setTimeout(…, 0)`), sin tocar el tiempo límite de un traslado. */
    nextTurn() {
      runZeroTimers()
    },
    set userActive(value: boolean) {
      userActive = value
    },
    /** El navegador descarta los traslados pendientes (no llega ningún `popstate`). */
    dropPending() {
      pending.length = 0
    },
    /** El navegador entrega los traslados pendientes. No corre turnos. */
    async flush() {
      await Promise.resolve()
      while (pending.length) {
        pending.shift()!()
        await Promise.resolve()
      }
    },
    /** Traslados y todos los turnos que hagan falta, hasta que no quede nada por pasar. */
    async settle() {
      for (let round = 0; round < 20; round++) {
        await this.flush()
        if (!runZeroTimers() && !pending.length) break
        await Promise.resolve()
      }
    },
    /** La persona toca Atrás o Adelante. */
    async user(delta: number) {
      history.go(delta)
      await this.flush()
    },
    env: {
      history: history as unknown as History,
      listen: (handler: (event: PopStateEvent) => void) => (ours = handler),
      pauseRouter: () => (pausedFrom = routerLocation),
      syncRouter: () => {
        syncs++
      },
      userActive: () => userActive,
      setTimeout: (fn: () => void, ms: number) => {
        timers.push({ fn, ms, id: ++timerId })
        return timerId
      },
      clearTimeout: (id: unknown) => {
        const at = timers.findIndex(timer => timer.id === id)
        if (at >= 0) timers.splice(at, 1)
      },
    },
  }
}

const page = (position: number, extra: State = {}): State => ({
  back: null,
  current: '/alquileres-uruguay',
  forward: null,
  position,
  replaced: position === 0,
  scroll: null,
  ...extra,
})

function overlay() {
  const state = { open: true, closed: 0 }
  const handle: OverlayHandle = {
    close: () => {
      state.open = false
      state.closed++
    },
  }
  return { state, handle }
}

describe('overlayPopAction', () => {
  const base = { current: '/alquileres-uruguay', position: 3 }
  const at = (marker: number, position = 3) => ({ ...page(position), [OVERLAY_STATE_KEY]: marker })

  it('sin popups abiertos, una entrada común no es nuestra', () => {
    expect(overlayPopAction(page(2), null, 0, base)).toEqual({ kind: 'pass' })
  })
  it('Atrás dentro de la pila cierra lo que está por encima', () => {
    expect(overlayPopAction(at(0), base, 1, base)).toEqual({ kind: 'close', keep: 0 })
    expect(overlayPopAction(at(1), base, 2, base)).toEqual({ kind: 'close', keep: 1 })
  })
  it('Adelante hacia un popup ya cerrado vuelve sin abrir nada', () => {
    expect(overlayPopAction(at(1), null, 0, base)).toEqual({ kind: 'rewind', by: 1 })
    expect(overlayPopAction(at(2), base, 1, base)).toEqual({ kind: 'rewind', by: 1 })
  })
  it('un salto a otra entrada del sitio suelta la pila', () => {
    expect(overlayPopAction(page(1), base, 2, base)).toEqual({ kind: 'release' })
  })
  it('una entrada de popup de otra página pasa a ser común', () => {
    expect(overlayPopAction(at(1, 9), null, 0, base)).toEqual({ kind: 'strip' })
  })
})

describe('createOverlayHistory', () => {
  it('abrir apila una entrada con la misma posición, el resto del estado intacto y el router en pausa', async () => {
    const browser = fakeBrowser(page(0, { cuRentalRef: { lat: -34.9, lon: -56.1 } }))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()

    expect(await history.open(filters.handle, () => true)).toBe(true)

    expect(browser.states).toHaveLength(2)
    expect(browser.states[1]).toMatchObject({
      current: '/alquileres-uruguay',
      position: 0,
      cuRentalRef: { lat: -34.9, lon: -56.1 },
      [OVERLAY_STATE_KEY]: 1,
    })
    expect(history.busy).toBe(true)
    expect(browser.routerPaused).toBe(true)
  })

  it('Atrás cierra el popup, la página queda y el router no navega', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    await history.open(filters.handle, () => true)

    await browser.user(-1)
    await browser.settle()

    expect(filters.state).toEqual({ open: false, closed: 1 })
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
    expect(history.busy).toBe(false)
    // Sin nada abierto, el router vuelve a escuchar: el Atrás siguiente es suyo.
    expect(browser.routerPaused).toBe(false)
  })

  it('cerrar a mano consume la entrada: el Atrás siguiente no queda muerto y es del router', async () => {
    const browser = fakeBrowser(page(0, { current: '/' }), 'router-first', '/')
    browser.routerPush('/alquileres-uruguay', 1)
    const history = createOverlayHistory(browser.env)
    const saved = overlay()
    await history.open(saved.handle, () => true)
    expect(browser.index).toBe(2)

    history.close(saved.handle)
    await browser.settle()

    expect(saved.state.closed).toBe(1)
    expect(browser.index).toBe(1)
    expect(browser.seenByRouter).toEqual([])
    expect(browser.routerPaused).toBe(false)

    await browser.user(-1)
    expect(browser.url).toBe('/')
    expect(browser.seenByRouter).toHaveLength(1)
    expect(browser.syncs).toBe(0)
  })

  it('anidados: Atrás cierra sólo el de arriba y el router sigue en pausa mientras quede uno', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)
    expect(browser.states[2]).toMatchObject({ [OVERLAY_STATE_KEY]: 2, position: 0 })

    await browser.user(-1)
    expect(zones.state.open).toBe(false)
    expect(filters.state.open).toBe(true)
    expect(browser.routerPaused).toBe(true)

    await browser.user(-1)
    await browser.settle()
    expect(filters.state.open).toBe(false)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
    expect(browser.routerPaused).toBe(false)
  })

  it('si el navegador nos avisa antes que al router, la pausa igual alcanza al traslado siguiente', async () => {
    const browser = fakeBrowser(page(0), 'ours-first')
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)

    await browser.user(-1)
    // La pausa de ahora se gastó en este mismo evento; vale la del turno siguiente.
    browser.nextTurn()
    expect(browser.routerPaused).toBe(true)

    await browser.user(-1)
    await browser.settle()
    expect(zones.state.closed).toBe(1)
    expect(filters.state.closed).toBe(1)
    expect(browser.seenByRouter).toEqual([])
    expect(browser.routerPaused).toBe(false)
  })

  it('cerrar a mano el de abajo se lleva al de arriba, con un solo traslado', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)

    history.close(filters.handle)
    await browser.settle()

    expect(zones.state.closed).toBe(1)
    expect(filters.state.closed).toBe(1)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
    expect(browser.routerPaused).toBe(false)
  })

  it('una navegación espera a que salgan las entradas, y el router no ve ese traslado (aplicar filtros)', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const viewer = overlay()
    await history.open(viewer.handle, () => true)

    let navigated = false
    const guard = history.unwind().then(() => (navigated = true))
    await Promise.resolve()
    expect(navigated).toBe(false)
    expect(viewer.state.open).toBe(false)

    // Llegó el popstate, pero la navegación sigue dos turnos después (ver `settle`).
    await browser.flush()
    expect(navigated).toBe(false)
    expect(history.busy).toBe(true)

    await browser.settle()
    await guard
    expect(navigated).toBe(true)
    expect(browser.index).toBe(0)
    expect(history.busy).toBe(false)
    // Lo que rompía la búsqueda: el router tomaba este traslado como una navegación propia y
    // cancelaba la que venía detrás.
    expect(browser.seenByRouter).toEqual([])
  })

  it('cerrar a mano y navegar en el mismo paso: la navegación espera igual', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const saved = overlay()
    await history.open(saved.handle, () => true)

    history.close(saved.handle)
    expect(history.busy).toBe(true)
    let navigated = false
    const guard = history.unwind().then(() => (navigated = true))
    await browser.settle()
    await guard

    expect(navigated).toBe(true)
    expect(saved.state.closed).toBe(1)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
  })

  // Filtrar desde el mapa a pantalla completa: el cajón se cierra (un traslado) y en el mismo paso
  // la navegación retira la entrada del mapa (otro). El segundo llegaba con el router sin pausa, lo
  // tomaba por una navegación y cancelaba la búsqueda.
  it('cerrar el de arriba y navegar en el mismo paso: el router no ve ninguno de los dos traslados', async () => {
    const browser = fakeBrowser(page(3))
    const stack = createOverlayHistory(browser.env)
    const map = overlay()
    const filters = overlay()
    await stack.open(map.handle, () => map.state.open)
    await stack.open(filters.handle, () => filters.state.open)
    stack.close(filters.handle)
    let arrived = false
    const waiting = stack.unwind().then(() => (arrived = true))
    await browser.settle()
    await waiting
    expect(arrived).toBe(true)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
    expect(browser.routerPaused).toBe(false)
  })
  it('un traslado lento (828 ms medidos) no adelanta la navegación ni la deshace al llegar', async () => {
    const browser = fakeBrowser(page(3))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    await history.open(filters.handle, () => filters.state.open)
    history.close(filters.handle)
    let navigated = false
    const guard = history.unwind().then(() => (navigated = true))

    // Dos segundos con la página ocupada: vence todo lo que venza antes y el `popstate` no llegó.
    for (const timer of browser.timers.filter(timer => timer.ms <= 2000)) timer.fn()
    await Promise.resolve()
    expect(navigated).toBe(false)

    await browser.settle()
    await guard
    expect(navigated).toBe(true)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
  })

  it('si el navegador descarta el traslado, el tiempo límite destraba la navegación', async () => {
    const browser = fakeBrowser(page(0, { current: '/' }), 'router-first', '/')
    browser.routerPush('/alquileres-uruguay', 1)
    const history = createOverlayHistory(browser.env)
    const viewer = overlay()
    await history.open(viewer.handle, () => true)

    let navigated = false
    const guard = history.unwind().then(() => (navigated = true))
    const limit = browser.timers.find(timer => timer.ms === OVERLAY_POP_TIMEOUT_MS)
    expect(limit).toBeDefined()
    limit!.fn()
    browser.nextTurn()
    browser.nextTurn()
    await guard
    expect(navigated).toBe(true)
    expect(history.busy).toBe(false)
  })

  it('una pausa que quedó sin gastar no se come un Atrás del router: se lo pone al día', async () => {
    const browser = fakeBrowser(page(0, { current: '/' }), 'router-first', '/')
    browser.routerPush('/alquileres-uruguay', 1)
    const history = createOverlayHistory(browser.env)
    const viewer = overlay()
    await history.open(viewer.handle, () => true)
    // El traslado del cierre nunca llega (el navegador lo descartó) y vence el tiempo límite.
    history.close(viewer.handle)
    browser.dropPending()
    browser.timers.find(timer => timer.ms === OVERLAY_POP_TIMEOUT_MS)!.fn()
    await browser.settle()
    expect(browser.routerPaused).toBe(true)

    // El Atrás siguiente es de verdad (a la entrada del popup, que quedó como una más).
    await browser.user(-1)
    await browser.settle()
    expect(browser.syncs).toBe(1)
    expect(browser.routerPaused).toBe(false)
  })

  it('abrir otro después de cerrar uno espera al traslado pendiente', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const alert = overlay()
    const login = overlay()
    await history.open(alert.handle, () => true)

    history.close(alert.handle)
    const opening = history.open(login.handle, () => true)
    await browser.settle()

    expect(await opening).toBe(true)
    expect(browser.index).toBe(1)
    expect(browser.states).toHaveLength(2)
    expect(browser.states[1]).toMatchObject({ [OVERLAY_STATE_KEY]: 1 })
    expect(browser.seenByRouter).toEqual([])
  })

  it('Adelante hacia un popup que se cerró con Atrás no reabre nada', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    await history.open(filters.handle, () => true)
    await browser.user(-1)
    await browser.settle()

    await browser.user(1)
    await browser.settle()

    expect(browser.index).toBe(0)
    expect(filters.state.closed).toBe(1)
    // El router ve el Adelante (misma dirección: no cambia nada) pero no la vuelta.
    expect(browser.seenByRouter).toHaveLength(1)
    expect(browser.routerPaused).toBe(false)
  })

  it('un salto a otra página con popups abiertos los cierra y pone al router al día', async () => {
    const browser = fakeBrowser(page(0, { current: '/' }), 'router-first', '/')
    browser.routerPush('/alquileres-uruguay', 1)
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)

    await browser.user(-3)
    await browser.settle()

    expect(filters.state.open).toBe(false)
    expect(zones.state.open).toBe(false)
    expect(browser.url).toBe('/')
    // El router estaba en pausa y no navegó solo: sin esto la dirección cambia y la página no.
    expect(browser.seenByRouter).toEqual([])
    expect(browser.syncs).toBe(1)
    expect(history.busy).toBe(false)
  })

  it('sin un gesto de la persona no se apila nada ni se pausa al router', async () => {
    const browser = fakeBrowser(page(0))
    browser.userActive = false
    const history = createOverlayHistory(browser.env)
    const alert = overlay()

    expect(await history.open(alert.handle, () => true)).toBe(false)
    expect(browser.states).toHaveLength(1)
    expect(browser.routerPaused).toBe(false)
    // Cerrarlo después no toca el historial.
    history.close(alert.handle)
    await browser.settle()
    expect(browser.index).toBe(0)
  })

  it('si se cerró antes de llegar a apilar, no deja una entrada colgada', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const menu = overlay()
    expect(await history.open(menu.handle, () => false)).toBe(false)
    expect(browser.states).toHaveLength(1)
    expect(browser.routerPaused).toBe(false)
  })

  it('cada cierre dice por qué: sólo Atrás devuelve el foco (el detalle del mapa, al marcador)', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const reasons: string[] = []
    const handle = (name: string): OverlayHandle => ({
      close: reason => reasons.push(`${name}:${reason}`),
    })
    const detail = handle('detalle')
    const viewer = handle('visor')
    await history.open(detail, () => true)
    await history.open(viewer, () => true)

    await browser.user(-1)
    expect(reasons).toEqual(['visor:back'])

    // «Ver ficha» desde el detalle: la página se va.
    const leaving = history.unwind()
    await browser.settle()
    await leaving
    expect(reasons).toEqual(['visor:back', 'detalle:navigation'])

    const saved = handle('guardados')
    const compare = handle('comparar')
    await history.open(saved, () => true)
    await history.open(compare, () => true)
    history.close(saved)
    await browser.settle()
    expect(reasons.slice(2)).toEqual(['comparar:manual', 'guardados:manual'])
  })

  it('el navegador no repone el scroll de cuando se abrió: manual mientras haya popups', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const detail = overlay()
    await history.open(detail.handle, () => true)
    expect(browser.history.scrollRestoration).toBe('manual')

    // Cerrado por código (salió de la vista): sigue en manual hasta un turno DESPUÉS del popstate,
    // que es cuando el navegador restaura.
    history.close(detail.handle)
    expect(browser.history.scrollRestoration).toBe('manual')
    await browser.flush()
    expect(browser.history.scrollRestoration).toBe('manual')
    browser.nextTurn()
    expect(browser.history.scrollRestoration).toBe('auto')
  })

  it('con Atrás pasa lo mismo, y abrir otro antes del turno no guarda "manual" como lo de antes', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const saved = overlay()
    await history.open(filters.handle, () => true)
    await browser.user(-1)
    expect(browser.history.scrollRestoration).toBe('manual')

    await history.open(saved.handle, () => true)
    browser.nextTurn()
    expect(browser.history.scrollRestoration).toBe('manual')

    history.close(saved.handle)
    await browser.flush()
    browser.nextTurn()
    expect(browser.history.scrollRestoration).toBe('auto')
  })

  it('una página que ya estaba en manual queda en manual', async () => {
    const browser = fakeBrowser(page(0))
    browser.history.scrollRestoration = 'manual'
    const history = createOverlayHistory(browser.env)
    const viewer = overlay()
    await history.open(viewer.handle, () => true)
    await browser.user(-1)
    await browser.settle()
    expect(browser.history.scrollRestoration).toBe('manual')
  })

  it('recargar sobre una entrada de popup la convierte en una entrada común', () => {
    const browser = fakeBrowser({ ...page(0), [OVERLAY_STATE_KEY]: 1 })
    createOverlayHistory(browser.env)
    expect(browser.states[0]).toMatchObject({ [OVERLAY_STATE_KEY]: 0, position: 0 })
  })
})
