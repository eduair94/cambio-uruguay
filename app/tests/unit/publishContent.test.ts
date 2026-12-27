import { spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { compiledCatalog } from '../../utils/contentCatalog'
import { contentHash } from '../../server/utils/contentHash'

// `scripts/publish-content.mjs` against a stand-in of the running app: it answers the version it is
// serving, as `/api/content/version` does, and picks up the file the script leaves.
const APP = join(__dirname, '..', '..')
const FILE = join(APP, '.data', 'contenido', 'catalogo.json')
const PENDING_PURGE = join(APP, '.data', 'contenido', 'purga-pendiente')
const hash = contentHash(compiledCatalog)
const OLD = 'a'.repeat(64)

let server: Server | undefined
afterEach(() => {
  server?.close()
  server = undefined
  rmSync(FILE, { force: true })
  rmSync(PENDING_PURGE, { force: true })
})

/** The app of a build whose compiled content has the hash `compiled`. */
async function app(compiled: string, answer?: () => string) {
  server = createServer((_request, response) => {
    const file = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null
    const served = file?.base === compiled ? contentHash(file.catalog) : compiled
    response.end(answer?.() ?? JSON.stringify({ hash: served, compiled }))
  })
  await new Promise<void>(done => server!.listen(0, '127.0.0.1', done))
  return String((server.address() as AddressInfo).port)
}

function publish(port: string, ...args: string[]) {
  return new Promise<{ status: number | null; output: string }>(done => {
    const child = spawn(process.execPath, [join(APP, 'scripts/publish-content.mjs'), ...args], {
      env: { ...process.env, APP_PORT: port },
    })
    let output = ''
    child.stdout.on('data', chunk => (output += chunk))
    child.stderr.on('data', chunk => (output += chunk))
    child.on('close', status => done({ status, output }))
  })
}

describe('publish-content.mjs', () => {
  it('--check valida sin tocar nada ni preguntarle a la app', async () => {
    const { status, output } = await publish('1', '--check')
    expect(output).toContain(`${compiledCatalog.guides.length} guides`)
    expect(output, 'el mismo hash que calcula la app').toContain(hash.slice(0, 12))
    expect(status).toBe(0)
    expect(existsSync(FILE)).toBe(false)
  }, 60_000)

  it('publica una vez, y la segunda no hay nada que hacer', async () => {
    const port = await app(OLD)
    const first = await publish(port)
    expect(first.output).toMatch(/^CONTENT=published$/m)
    expect(first.status).toBe(0)
    expect(JSON.parse(readFileSync(FILE, 'utf8')).base).toBe(OLD)
    // Lo que hace deploy.sh después de purgar.
    expect(existsSync(PENDING_PURGE)).toBe(true)
    rmSync(PENDING_PURGE)

    const second = await publish(port)
    expect(second.output).toMatch(/^CONTENT=unchanged$/m)
    expect(second.status).toBe(0)
  }, 90_000)

  it('una publicación cortada antes de purgar sigue pendiente en la corrida siguiente', async () => {
    const port = await app(OLD)
    await publish(port)
    // Nadie purgó: el contenido ya es el mismo y aun así hay que purgar.
    const { status, output } = await publish(port)
    expect(output).toMatch(/^CONTENT=published$/m)
    expect(status).toBe(0)
    expect(existsSync(PENDING_PURGE)).toBe(true)
  }, 90_000)

  it('cuando el build ya trae este contenido saca el archivo de antes', async () => {
    await publish(await app(OLD))
    server!.close()
    rmSync(PENDING_PURGE)
    expect(existsSync(FILE)).toBe(true)
    const { status, output } = await publish(await app(hash))
    expect(output).toMatch(/^CONTENT=unchanged$/m)
    expect(status).toBe(0)
    expect(existsSync(FILE)).toBe(false)
  }, 90_000)

  it('una app que no sabe contestar la versión termina en error y sin archivo', async () => {
    const { status, output } = await publish(await app(OLD, () => '<html>'))
    expect(status).toBe(1)
    expect(output).not.toMatch(/^CONTENT=/m)
    expect(existsSync(FILE)).toBe(false)
    expect(existsSync(PENDING_PURGE)).toBe(false)
  }, 60_000)
})
