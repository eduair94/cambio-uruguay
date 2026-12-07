// Una visita automatizada cargaba una página y bajaba además el precache entero del service
// worker. El worker no se registra para un navegador manejado por un programa; para un lector,
// el registro queda exactamente como estaba.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WORKER_AUTOMATION_KEY } from '../../utils/automatedClient'

const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'

interface Client {
  webdriver?: boolean
  userAgent?: string
  /** `false`: a browser without service workers. */
  worker?: boolean
  /** localStorage contents; `'blocked'` makes reading the storage throw. */
  storage?: Record<string, string> | 'blocked'
}

beforeEach(() => {
  vi.resetModules()
  vi.stubGlobal('defineNuxtPlugin', (plugin: unknown) => plugin)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function start(client: Client) {
  const register = vi.fn().mockResolvedValue({ scope: '/' })
  const container = { register }
  const navigator: Record<string, unknown> = {
    webdriver: client.webdriver ?? false,
    userAgent: client.userAgent ?? CHROME,
  }
  if (client.worker !== false) navigator.serviceWorker = container
  vi.stubGlobal('navigator', navigator)
  const stored = client.storage ?? {}
  const window = {}
  Object.defineProperty(window, 'localStorage', {
    get() {
      if (stored === 'blocked') throw new DOMException('denied', 'SecurityError')
      return { getItem: (name: string) => stored[name] ?? null }
    },
  })
  vi.stubGlobal('window', window)
  const { default: plugin } = await import('../../plugins/pwa-automation-guard.client')
  ;(plugin as unknown as { setup: () => void }).setup()
  return { register, container }
}

describe('service worker and automated browsers', () => {
  it('leaves the registration of a reader untouched', async () => {
    const { register, container } = await start({})
    expect(container.register).toBe(register)
    await expect(container.register()).resolves.toEqual({ scope: '/' })
  })

  it('rejects the registration of a browser driven by a program', async () => {
    const { register, container } = await start({ webdriver: true })
    await expect(container.register()).rejects.toMatchObject({ name: 'AbortError' })
    expect(register).not.toHaveBeenCalled()
  })

  it('rejects it for headless Chrome and for our own audits', async () => {
    for (const userAgent of [
      CHROME.replace('Chrome/', 'HeadlessChrome/'),
      `${CHROME} cu-seo-audit`,
    ]) {
      const { register, container } = await start({ userAgent })
      await expect(container.register()).rejects.toMatchObject({ name: 'AbortError' })
      expect(register).not.toHaveBeenCalled()
    }
  })

  it('lets a test that asks for the worker register it', async () => {
    const { register, container } = await start({
      webdriver: true,
      storage: { [WORKER_AUTOMATION_KEY]: '1' },
    })
    expect(container.register).toBe(register)
  })

  // The internal mark is about measurement: the owner's browser does use the PWA.
  it('does not treat the internal-browser mark as automation', async () => {
    const { register, container } = await start({ storage: { cu_internal: '1' } })
    expect(container.register).toBe(register)
  })

  it('keeps an automated browser without a worker when its storage is blocked', async () => {
    const { register, container } = await start({ webdriver: true, storage: 'blocked' })
    await expect(container.register()).rejects.toMatchObject({ name: 'AbortError' })
    expect(register).not.toHaveBeenCalled()
  })

  it('does not throw for a reader whose storage is blocked', async () => {
    const { register, container } = await start({ storage: 'blocked' })
    expect(container.register).toBe(register)
  })

  it('does nothing in a browser without service workers', async () => {
    await expect(start({ webdriver: true, worker: false })).resolves.toBeDefined()
  })

  // The module registers in a plugin with `enforce: 'post'`: the veto has to be in place first.
  it('runs before the plugin that registers the worker', async () => {
    const { default: plugin } = await import('../../plugins/pwa-automation-guard.client')
    expect((plugin as unknown as { enforce: string }).enforce).toBe('pre')
  })
})
