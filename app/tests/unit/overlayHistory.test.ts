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
 * Un historial en memoria con las mismas reglas del navegador: `pushState` corta lo que hay
 * adelante, `go` es asíncrono y avisa con `popstate`, primero a quien escucha en captura.
 */
type State = Record<string, unknown> | null

function fakeBrowser(first: State) {
  const entries: State[] = [first]
  let index = 0
  let capture: ((event: PopStateEvent) => void) | null = null
  /** Lo que verían vue-router, Vuetify y useInfiniteFeed. */
  const seenByRouter: State[] = []
  const pending: (() => void)[] = []
  const timers: { fn: () => void; ms: number; id: number }[] = []
  let userActive = true
  let timerId = 0

  const dispatch = () => {
    let stopped = false
    const event = {
      state: entries[index],
      stopImmediatePropagation: () => (stopped = true),
    } as unknown as PopStateEvent
    capture?.(event)
    if (!stopped) seenByRouter.push(entries[index]!)
  }
  const history = {
    scrollRestoration: 'auto' as ScrollRestoration,
    get state() {
      return entries[index]
    },
    pushState(state: State) {
      entries.splice(index + 1)
      entries.push(state)
      index++
    },
    replaceState(state: State) {
      entries[index] = state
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
  return {
    entries,
    seenByRouter,
    timers,
    get index() {
      return index
    },
    history,
    /** Corre los turnos pendientes (`setTimeout(…, 0)`), no el tiempo límite de un traslado. */
    nextTurn() {
      for (const timer of timers.filter(timer => timer.ms === 0)) {
        timers.splice(timers.indexOf(timer), 1)
        timer.fn()
      }
    },
    set userActive(value: boolean) {
      userActive = value
    },
    /** El navegador entrega los traslados pendientes. */
    async flush() {
      await Promise.resolve()
      while (pending.length) {
        pending.shift()!()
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
      listen: (handler: (event: PopStateEvent) => void) => (capture = handler),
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
  it('abrir apila una entrada con la misma posición y el resto del estado intacto', async () => {
    const browser = fakeBrowser(page(0, { cuRentalRef: { lat: -34.9, lon: -56.1 } }))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()

    expect(await history.open(filters.handle, () => true)).toBe(true)

    expect(browser.entries).toHaveLength(2)
    expect(browser.entries[1]).toMatchObject({
      current: '/alquileres-uruguay',
      position: 0,
      cuRentalRef: { lat: -34.9, lon: -56.1 },
      [OVERLAY_STATE_KEY]: 1,
    })
    expect(history.busy).toBe(true)
  })

  it('Atrás cierra el popup, la página queda y el router no se entera', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    await history.open(filters.handle, () => true)

    await browser.user(-1)

    expect(filters.state).toEqual({ open: false, closed: 1 })
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
    expect(history.busy).toBe(false)
  })

  it('cerrar a mano consume la entrada: el Atrás siguiente no queda muerto', async () => {
    const browser = fakeBrowser(page(0))
    browser.env.history.pushState(page(1), '')
    const history = createOverlayHistory(browser.env)
    const saved = overlay()
    await history.open(saved.handle, () => true)
    expect(browser.index).toBe(2)

    history.close(saved.handle)
    await browser.flush()

    expect(saved.state.closed).toBe(1)
    expect(browser.index).toBe(1)
    expect(browser.seenByRouter).toEqual([])
    // El Atrás de la persona ahora sí es una navegación, y la ve el router.
    await browser.user(-1)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toHaveLength(1)
  })

  it('anidados: Atrás cierra sólo el de arriba', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)
    expect(browser.entries[2]).toMatchObject({ [OVERLAY_STATE_KEY]: 2, position: 0 })

    await browser.user(-1)
    expect(zones.state.open).toBe(false)
    expect(filters.state.open).toBe(true)

    await browser.user(-1)
    expect(filters.state.open).toBe(false)
    expect(browser.index).toBe(0)
  })

  it('cerrar a mano el de abajo se lleva al de arriba, con un solo traslado', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)

    history.close(filters.handle)
    await browser.flush()

    expect(zones.state.closed).toBe(1)
    expect(filters.state.closed).toBe(1)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toEqual([])
  })

  it('una navegación espera a que salgan las entradas de los popups', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const viewer = overlay()
    await history.open(viewer.handle, () => true)

    let navigated = false
    const guard = history.unwind().then(() => (navigated = true))
    await Promise.resolve()
    expect(navigated).toBe(false)
    expect(viewer.state.open).toBe(false)

    await browser.flush()
    await guard
    expect(navigated).toBe(true)
    expect(browser.index).toBe(0)
    expect(history.busy).toBe(false)
  })

  it('si el navegador descarta el traslado, el tiempo límite destraba la navegación', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const viewer = overlay()
    await history.open(viewer.handle, () => true)

    let navigated = false
    const guard = history.unwind().then(() => (navigated = true))
    expect(browser.timers).toHaveLength(1)
    expect(browser.timers[0]!.ms).toBe(OVERLAY_POP_TIMEOUT_MS)
    browser.timers[0]!.fn()
    await guard
    expect(navigated).toBe(true)
    expect(history.busy).toBe(false)
  })

  it('abrir otro después de cerrar uno espera al traslado pendiente', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const alert = overlay()
    const login = overlay()
    await history.open(alert.handle, () => true)

    history.close(alert.handle)
    const opening = history.open(login.handle, () => true)
    await browser.flush()

    expect(await opening).toBe(true)
    expect(browser.index).toBe(1)
    expect(browser.entries).toHaveLength(2)
    expect(browser.entries[1]).toMatchObject({ [OVERLAY_STATE_KEY]: 1 })
  })

  it('Adelante hacia un popup que se cerró con Atrás no reabre nada', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    await history.open(filters.handle, () => true)
    await browser.user(-1)

    await browser.user(1)

    expect(browser.index).toBe(0)
    expect(filters.state.closed).toBe(1)
    expect(browser.seenByRouter).toEqual([])
  })

  it('un salto a otra página con popups abiertos los cierra y deja navegar al router', async () => {
    const browser = fakeBrowser(page(0, { current: '/' }))
    browser.env.history.pushState(page(1), '')
    const history = createOverlayHistory(browser.env)
    const filters = overlay()
    const zones = overlay()
    await history.open(filters.handle, () => true)
    await history.open(zones.handle, () => true)

    await browser.user(-3)

    expect(filters.state.open).toBe(false)
    expect(zones.state.open).toBe(false)
    expect(browser.index).toBe(0)
    expect(browser.seenByRouter).toHaveLength(1)
    expect(history.busy).toBe(false)
  })

  it('sin un gesto de la persona no se apila nada', async () => {
    const browser = fakeBrowser(page(0))
    browser.userActive = false
    const history = createOverlayHistory(browser.env)
    const alert = overlay()

    expect(await history.open(alert.handle, () => true)).toBe(false)
    expect(browser.entries).toHaveLength(1)
    // Cerrarlo después no toca el historial.
    history.close(alert.handle)
    await browser.flush()
    expect(browser.index).toBe(0)
  })

  it('si se cerró antes de llegar a apilar, no deja una entrada colgada', async () => {
    const browser = fakeBrowser(page(0))
    const history = createOverlayHistory(browser.env)
    const menu = overlay()
    expect(await history.open(menu.handle, () => false)).toBe(false)
    expect(browser.entries).toHaveLength(1)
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
    await browser.flush()
    await leaving
    expect(reasons).toEqual(['visor:back', 'detalle:navigation'])

    const saved = handle('guardados')
    const compare = handle('comparar')
    await history.open(saved, () => true)
    await history.open(compare, () => true)
    history.close(saved)
    await browser.flush()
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
    browser.nextTurn()
    expect(browser.history.scrollRestoration).toBe('manual')
  })

  it('recargar sobre una entrada de popup la convierte en una entrada común', () => {
    const browser = fakeBrowser({ ...page(0), [OVERLAY_STATE_KEY]: 1 })
    createOverlayHistory(browser.env)
    expect(browser.entries[0]).toMatchObject({ [OVERLAY_STATE_KEY]: 0, position: 0 })
  })
})
