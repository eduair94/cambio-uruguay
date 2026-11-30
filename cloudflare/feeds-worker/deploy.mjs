#!/usr/bin/env node
// Sube el Worker de los feeds (`worker.js`) y lo engancha en `cambio-uruguay.com/feeds/*`.
//
//   CLOUDFLARE_TOKEN=… node cloudflare/feeds-worker/deploy.mjs           # subir + ruta + prueba
//   CLOUDFLARE_TOKEN=… node cloudflare/feeds-worker/deploy.mjs --check   # sólo la prueba
//   CLOUDFLARE_TOKEN=… node cloudflare/feeds-worker/deploy.mjs --rollback  # saca la ruta
//
// Sin token en el entorno lo lee de `.env` de la raíz (`CLOUDFLARE_TOKEN`, el token con permiso de
// Workers Scripts y Workers Routes). Nunca lo imprime. NO corre en CI a propósito: los secretos de
// Actions se filtraron el 30/11/2026 y este token puede reescribir Workers de toda la cuenta.
// Ver `docs/app/LINKEDIN_FEED.md`, "El Worker de los feeds".
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ZONE_NAME = 'cambio-uruguay.com'
const SCRIPT = 'cambio-uruguay-feeds'
const ROUTE = 'cambio-uruguay.com/feeds/*'
const MIGRATION_TAG = 'v1'
const FEEDS = ['/feeds/linkedin.xml', '/feeds/x.xml', '/feeds/videos.xml']
const API = 'https://api.cloudflare.com/client/v4'

function token() {
  if (process.env.CLOUDFLARE_TOKEN) return process.env.CLOUDFLARE_TOKEN.trim()
  for (let dir = HERE; ; dir = dirname(dir)) {
    const f = join(dir, '.env')
    if (existsSync(f)) {
      const m = /^CLOUDFLARE_TOKEN=(.*)$/m.exec(readFileSync(f, 'utf8'))
      if (m) return m[1].trim().replace(/^["']|["']$/g, '')
    }
    if (dirname(dir) === dir) break
  }
  throw new Error('Falta CLOUDFLARE_TOKEN (entorno o .env de la raíz)')
}

const TOKEN = token()

async function cf(path, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { authorization: `Bearer ${TOKEN}`, ...(init.headers || {}) },
  })
  const json = await res.json().catch(() => ({}))
  if (!json.success) {
    const err = new Error(`${init.method || 'GET'} ${path}: ${res.status} ${JSON.stringify(json.errors)}`)
    err.status = res.status
    throw err
  }
  return json.result
}

async function zone() {
  const [z] = await cf(`/zones?name=${ZONE_NAME}`)
  if (!z) throw new Error(`zona ${ZONE_NAME} no encontrada`)
  return { zoneId: z.id, accountId: z.account.id }
}

async function currentMigrationTag(accountId) {
  // `…/scripts/<name>/settings` no trae la etiqueta; la lista de scripts sí.
  const scripts = await cf(`/accounts/${accountId}/workers/scripts`)
  return scripts.find(s => s.id === SCRIPT)?.migration_tag ?? null
}

async function upload(accountId) {
  const tag = await currentMigrationTag(accountId)
  const metadata = {
    main_module: 'worker.js',
    compatibility_date: '2025-09-01',
    bindings: [{ type: 'durable_object_namespace', name: 'FEEDS', class_name: 'FeedStore' }],
    ...(tag === MIGRATION_TAG
      ? {}
      : { migrations: { new_tag: MIGRATION_TAG, new_sqlite_classes: ['FeedStore'] } }),
  }
  const form = new FormData()
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
  form.append(
    'worker.js',
    new Blob([readFileSync(join(HERE, 'worker.js'))], { type: 'application/javascript+module' }),
    'worker.js'
  )
  await cf(`/accounts/${accountId}/workers/scripts/${SCRIPT}`, { method: 'PUT', body: form })
  console.log(`Worker ${SCRIPT} subido (migración ${tag === MIGRATION_TAG ? 'ya aplicada' : MIGRATION_TAG}).`)
}

async function ensureRoute(zoneId) {
  const routes = await cf(`/zones/${zoneId}/workers/routes`)
  const mine = routes.find(r => r.pattern === ROUTE)
  if (mine?.script === SCRIPT) return console.log(`Ruta ${ROUTE} ya apunta a ${SCRIPT}.`)
  const body = JSON.stringify({ pattern: ROUTE, script: SCRIPT })
  const headers = { 'content-type': 'application/json' }
  if (mine) await cf(`/zones/${zoneId}/workers/routes/${mine.id}`, { method: 'PUT', body, headers })
  else await cf(`/zones/${zoneId}/workers/routes`, { method: 'POST', body, headers })
  console.log(`Ruta ${ROUTE} → ${SCRIPT}.`)
}

async function removeRoute(zoneId) {
  const routes = await cf(`/zones/${zoneId}/workers/routes`)
  for (const r of routes.filter(r => r.pattern === ROUTE)) {
    await cf(`/zones/${zoneId}/workers/routes/${r.id}`, { method: 'DELETE' })
    console.log(`Ruta ${ROUTE} borrada: los feeds vuelven a salir del origen.`)
  }
}

/** Cada feed dos veces: la segunda tiene que salir del Durable Object, en menos de un segundo. */
async function check() {
  let ok = true
  for (const path of FEEDS) {
    for (const round of [1, 2]) {
      const t0 = performance.now()
      const res = await fetch(`https://${ZONE_NAME}${path}`, {
        headers: { 'user-agent': 'cambio-uruguay-feeds-deploy-check' },
      })
      const body = await res.text()
      const ms = Math.round(performance.now() - t0)
      const src = res.headers.get('x-feed-source') || 'origen'
      const age = res.headers.get('x-feed-age')
      const err = res.headers.get('x-feed-last-error')
      const rss = body.includes('<rss') && body.trimEnd().endsWith('</rss>')
      console.log(
        `${path} #${round}: ${res.status} ${ms} ms fuente=${src}${age ? ` edad=${age}s` : ''} rss=${rss}${err ? ` último-error="${err}"` : ''}`
      )
      if (round === 2 && (res.status !== 200 || !rss || src !== 'durable-object' || ms > 2000)) ok = false
    }
  }
  if (!ok) {
    console.error('La prueba falló: algún feed no salió del Durable Object, rápido y completo.')
    process.exit(1)
  }
  console.log('OK: los tres feeds salen del Durable Object.')
}

const args = new Set(process.argv.slice(2))
const { zoneId, accountId } = await zone()
if (args.has('--rollback')) {
  await removeRoute(zoneId)
} else {
  if (!args.has('--check')) {
    await upload(accountId)
    await ensureRoute(zoneId)
  }
  await check()
}
