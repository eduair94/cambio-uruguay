// Keep aligned with nitropack/dist/presets/node/runtime/node-server.mjs.
import '#nitro-internal-pollyfills'
import { Server as HttpServer } from 'node:http'
import { Server as HttpsServer } from 'node:https'
import wsAdapter from 'crossws/adapters/node'
import destr from 'destr'
import { toNodeListener } from 'h3'
import { useNitroApp, useRuntimeConfig } from 'nitropack/runtime'
import {
  setupGracefulShutdown,
  startScheduleRunner,
  trapUnhandledNodeErrors,
} from 'nitropack/runtime/internal'
import {
  needsWorkerReadiness,
  warmWorkerBeforeReady,
  WORKER_READINESS_PATH,
} from './utils/workerReadiness'
import { createPropertySsrListener } from './utils/propertySsrAdmission'
import { keepScheduledTasksFor, workerInstanceIndex } from './utils/workerInstance'
// The list `startScheduleRunner()` reads (nuxt.config.ts `nitro.scheduledTasks`). Declared in
// types/nitro-virtual-tasks.d.ts: Nitro ships no types for its virtual modules.
import { scheduledTasks } from '#nitro-internal-virtual/tasks'

async function startServer() {
  const cert = process.env.NITRO_SSL_CERT
  const key = process.env.NITRO_SSL_KEY
  const nitroApp = useNitroApp()
  const send = needsWorkerReadiness(import.meta.dev, process.env.pm_id, Boolean(process.send))
    ? process.send?.bind(process)
    : undefined

  // A listening cluster worker already receives public requests, even before its
  // PM2 ready message. Finish this worker's first SSR BEFORE joining the socket.
  if (send) {
    const started = Date.now()
    // Nitro starts its plugins without awaiting them, and @nuxtjs/i18n 10 registers the request
    // hook that builds its server context only after an async cache cleanup. A render issued in
    // this same tick gets there first and fails with "Nuxt I18n server context has not been set up
    // yet"; one turn of the event loop lets those plugins finish.
    await new Promise(resolve => setImmediate(resolve))
    await warmWorkerBeforeReady(
      () =>
        nitroApp.localFetch(WORKER_READINESS_PATH, {
          headers: { host: 'cambio-uruguay.com', 'accept-language': 'es-UY,es;q=0.9' },
          redirect: 'manual',
        }),
      () => {}
    )
    console.info(`[pm2-ready] worker ${process.pid} rendered SSR in ${Date.now() - started}ms`)
  }

  const nodeListener = createPropertySsrListener(toNodeListener(nitroApp.h3App))
  const server =
    cert && key ? new HttpsServer({ key, cert }, nodeListener) : new HttpServer(nodeListener)
  const port = destr(process.env.NITRO_PORT || process.env.PORT) || 3e3
  const host = process.env.NITRO_HOST || process.env.HOST
  const path = process.env.NITRO_UNIX_SOCKET
  const listener = server.listen(path ? { path } : { port, host }, (err?: Error) => {
    if (err) {
      console.error(err)
      process.exit(1)
    }
    send?.('ready')
    const protocol = cert && key ? 'https' : 'http'
    const addressInfo = listener.address()
    if (typeof addressInfo === 'string') {
      console.log(`Listening on unix socket ${addressInfo}`)
      return
    }
    if (!addressInfo) return
    const baseURL = (useRuntimeConfig().app.baseURL || '').replace(/\/$/, '')
    const url = `${protocol}://${addressInfo.family === 'IPv6' ? `[${addressInfo.address}]` : addressInfo.address}:${addressInfo.port}${baseURL}`
    console.log(`Listening on ${url}`)
  })
  trapUnhandledNodeErrors()
  setupGracefulShutdown(listener, nitroApp)
  if (import.meta._websocket) {
    const { handleUpgrade } = wsAdapter(nitroApp.h3App.websocket)
    server.on('upgrade', handleUpgrade)
  }
  if (import.meta._tasks && !process.env.CU_DEPLOY_PREFLIGHT) {
    // Every worker runs the schedule, but only the first two run the site's own tasks (mail,
    // alerts, blog…); the others only warm their in-memory caches (server/utils/workerInstance.ts).
    const instance = workerInstanceIndex(process.env)
    const dropped = keepScheduledTasksFor(scheduledTasks || [], instance)
    if (dropped.length)
      console.info(`[tasks] worker ${instance} skips ${dropped.length} site tasks`)
    startScheduleRunner()
  }
}

export const startup = startServer().catch(error => {
  console.error('[pm2-ready] worker startup failed', error)
  process.exit(1)
})

export default {}
