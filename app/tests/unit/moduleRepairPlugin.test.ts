// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Revisión del 26/12/2026, medida en el sitio con un script equivocado: Nuxt recargaba 3 ms después
// del segundo `app:error`, sin esperar la reparación. En una red lenta eran dos recargas, y en una
// rápida el informe a Sentry se perdía.
const file = '/_nuxt/BJlzX8-i.js'
const missing = () =>
  new SyntaxError(`The requested module '${file}' does not provide an export named 'a'`)

type Hooks = Record<string, (error?: unknown) => unknown>
async function start() {
  const hooks: Hooks = {}
  const { default: plugin } = await import('../../plugins/00.ssr-snapshot.client')
  ;(plugin as unknown as { setup: (app: unknown) => void }).setup({
    payload: { serverRendered: true, error: null },
    hook: (name: string, run: Hooks[string]) => void (hooks[name] = run),
  })
  return hooks
}

describe('la reparación al arrancar', () => {
  let held: string
  const reload = vi.fn()
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    held = 'export const other = 1'
    document.body.innerHTML = '<div id="__nuxt"><h1>Dólar</h1></div>'
    sessionStorage.clear()
    reload.mockClear()
    vi.stubGlobal('defineNuxtPlugin', (plugin: unknown) => plugin)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, { cache }: RequestInit) => {
        if (cache === 'reload') held = 'export const a = 1'
        return new Response(cache === 'force-cache' ? held : 'export const a = 1')
      })
    )
    // jsdom no deja reemplazar `location.reload`.
    const { href, origin, pathname, search, hash } = window.location
    vi.stubGlobal('window', {
      location: { href, origin, pathname, search, hash, reload },
      sessionStorage,
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('frena la recarga de Nuxt en el acto, no demora a Sentry y recarga una sola vez', async () => {
    const hooks = await start()
    // Sin promesa: hookable espera cada hook antes de llamar al siguiente, que es el de Sentry.
    expect(hooks['app:error']!(missing())).toBeUndefined()
    const mark = JSON.parse(sessionStorage.getItem('nuxt:reload')!)
    const { pathname, search, hash } = window.location
    expect(mark.path).toBe(`${pathname}${search}${hash}`)
    expect(mark.expires).toBeGreaterThan(Date.now() + 8000)
    hooks['app:error']!(missing())
    await vi.advanceTimersByTimeAsync(1000)
    expect(held).toBe('export const a = 1')
    expect(reload).toHaveBeenCalledOnce()
  })

  it('no toca nada con otro error, ni cuando la página ya se dibujó', async () => {
    const hooks = await start()
    hooks['app:error']!(new Error('otra cosa'))
    const drawn = await (vi.resetModules(), start())
    drawn['app:suspense:resolve']!()
    drawn['app:error']!(missing())
    await vi.advanceTimersByTimeAsync(1000)
    expect(sessionStorage.getItem('nuxt:reload')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })
})
