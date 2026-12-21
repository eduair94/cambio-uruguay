import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { transformSync } from 'esbuild'
import { describe, expect, it, vi } from 'vitest'
import { createPropertySsrListener } from '../../server/utils/propertySsrAdmission'
import { keepScheduledTasksFor, workerInstanceIndex } from '../../server/utils/workerInstance'
import {
  needsWorkerReadiness,
  warmWorkerBeforeReady,
  WORKER_READINESS_PATH,
} from '../../server/utils/workerReadiness'

// Transpile the actual entry, then replace its imported runtime bindings with
// mocks. This exercises asynchronous startup and listen ordering without a server.
const source = readFileSync(new URL('../../server/entry.ts', import.meta.url), 'utf8')
const code = transformSync(source, {
  loader: 'ts',
  format: 'esm',
  target: 'es2019',
  define: {
    'import.meta.dev': 'false',
    'import.meta._websocket': 'true',
    'import.meta._tasks': 'true',
  },
})
  .code.replace(/^import[\s\S]*?;\n/gm, '')
  .replace(/^export\s*\{[\s\S]*?\};?\n?/gm, '')

function runEntry(
  render: () => Promise<{ status: number; text(): Promise<string> }>,
  preflight = false,
  instance = '0'
) {
  const scheduledTasks = [
    { cron: '*/10 * * * *', tasks: ['alerts:check'] },
    { cron: '3-58/5 * * * *', tasks: ['rentals:fit-warm'] },
  ]
  const listen = vi.fn()
  const send = vi.fn()
  const construct = vi.fn()
  const schedule = vi.fn()
  const graceful = vi.fn()
  const upgrade = vi.fn()
  class Server {
    constructor() {
      construct()
    }
    listen(options: unknown, callback: () => void) {
      listen(options)
      queueMicrotask(callback)
      return this
    }
    address() {
      return { family: 'IPv4', address: '127.0.0.1', port: 3311 }
    }
    on(event: string) {
      upgrade(event)
    }
  }
  const result = runInNewContext(`(async () => {${code}; await startup})()`, {
    HttpServer: Server,
    HttpsServer: Server,
    wsAdapter: () => ({ handleUpgrade: () => {} }),
    destr: Number,
    toNodeListener: () => () => {},
    createPropertySsrListener,
    useNitroApp: () => ({ h3App: {}, localFetch: render }),
    useRuntimeConfig: () => ({ app: { baseURL: '/' } }),
    setupGracefulShutdown: graceful,
    startScheduleRunner: () => schedule(scheduledTasks.map(entry => [...entry.tasks])),
    scheduledTasks,
    keepScheduledTasksFor,
    workerInstanceIndex,
    trapUnhandledNodeErrors: () => {},
    needsWorkerReadiness,
    warmWorkerBeforeReady,
    WORKER_READINESS_PATH,
    process: {
      env: {
        pm_id: instance,
        NODE_APP_INSTANCE: instance,
        NITRO_PORT: '3311',
        ...(preflight ? { CU_DEPLOY_PREFLIGHT: '1' } : {}),
      },
      pid: 123,
      send,
      exit: () => {
        throw new Error('exit')
      },
    },
    console: { log() {}, info() {}, error() {} },
    setImmediate,
  }) as Promise<void>
  return { result, listen, send, construct, schedule, graceful, upgrade }
}

describe('production worker entry', () => {
  it('does not create or listen on a socket until its own SSR completes', async () => {
    let finish!: (value: { status: number; text(): Promise<string> }) => void
    const render = vi.fn(
      () => new Promise<{ status: number; text(): Promise<string> }>(resolve => (finish = resolve))
    )
    const entry = runEntry(render)
    await vi.waitFor(() =>
      expect(render).toHaveBeenCalledWith(
        '/acerca',
        expect.objectContaining({ redirect: 'manual' })
      )
    )
    expect(entry.construct).not.toHaveBeenCalled()
    expect(entry.listen).not.toHaveBeenCalled()
    expect(entry.send).not.toHaveBeenCalled()
    finish({ status: 200, text: async () => '<h1>Sobre Cambio Uruguay</h1>' })
    await entry.result
    expect(entry.listen).toHaveBeenCalledOnce()
    expect(entry.send).toHaveBeenCalledWith('ready')
    expect(entry.graceful).toHaveBeenCalledOnce()
    expect(entry.upgrade).toHaveBeenCalledWith('upgrade')
    expect(entry.schedule).toHaveBeenCalledOnce()
  })

  it('renders only after the plugins still awaiting at startup have finished', async () => {
    // Stands in for @nuxtjs/i18n 10: its Nitro plugin awaits a cache cleanup before registering
    // the request hook SSR needs, and Nitro does not await plugins before the entry runs.
    let pluginReady = false
    void Promise.resolve()
      .then(() => undefined)
      .then(() => {
        pluginReady = true
      })
    const entry = runEntry(async () =>
      pluginReady
        ? { status: 200, text: async () => '<h1>Cambio Uruguay</h1>' }
        : { status: 500, text: async () => 'Nuxt I18n server context has not been set up yet.' }
    )
    await entry.result
    expect(entry.send).toHaveBeenCalledWith('ready')
  })

  it('never opens a socket or announces ready after failed SSR', async () => {
    const entry = runEntry(async () => ({ status: 500, text: async () => 'error' }))
    await expect(entry.result).rejects.toThrow('exit')
    expect(entry.construct).not.toHaveBeenCalled()
    expect(entry.listen).not.toHaveBeenCalled()
    expect(entry.send).not.toHaveBeenCalled()
  })

  it('does not start scheduled jobs in a deployment preflight', async () => {
    const entry = runEntry(
      async () => ({ status: 200, text: async () => '<h1>Cambio Uruguay</h1>' }),
      true
    )
    await entry.result
    expect(entry.send).toHaveBeenCalledWith('ready')
    expect(entry.schedule).not.toHaveBeenCalled()
  })

  it('keeps every scheduled task on the first workers and only the warms on the others', async () => {
    const ok = async () => ({ status: 200, text: async () => '<h1>Cambio Uruguay</h1>' })
    const first = runEntry(ok, false, '1')
    await first.result
    expect(first.schedule).toHaveBeenCalledWith([['alerts:check'], ['rentals:fit-warm']])
    const extra = runEntry(ok, false, '2')
    await extra.result
    expect(extra.schedule).toHaveBeenCalledWith([[], ['rentals:fit-warm']])
  })
})
