import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
let child
let nextId = 0
const pending = new Map()

before(() => {
  process.env.ELPAIS_USAGE_FILE = join(mkdtempSync(join(tmpdir(), 'elpais-protocol-')), 'usage.json')
  child = spawn(process.execPath, [join(ROOT, 'index.mjs')], {
    env: { ...process.env, ELPAIS_CDP_URL: 'http://127.0.0.1:1' },
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  let buffer = ''
  child.stdout.setEncoding('utf8').on('data', chunk => {
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.trim()) continue
      const message = JSON.parse(line)
      const request = pending.get(message.id)
      if (!request) continue
      pending.delete(message.id)
      message.error ? request.reject(message.error) : request.resolve(message.result)
    }
  })
  child.on('exit', () => {
    for (const request of pending.values()) request.reject(new Error('el servidor terminó'))
    pending.clear()
  })
})

after(() => {
  if (child && child.exitCode === null) child.stdin.end()
})

function request(method, params) {
  const id = ++nextId
  const result = new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
  return result
}

test('initialize y tools/list exponen sólo las cuatro lecturas y el filtro', async () => {
  const initialized = await request('initialize', { protocolVersion: '2025-06-18' })
  assert.equal(initialized.serverInfo.name, 'elpais')
  assert.match(initialized.instructions, /escritura desde cero/)
  const { tools } = await request('tools/list')
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['elpais_latest', 'elpais_read', 'elpais_search', 'elpais_status'])
  for (const tool of tools) assert.equal(tool.annotations.readOnlyHint, true)
})

test('status informa el día sin red ni consumos', async () => {
  const result = await request('tools/call', { name: 'elpais_status', arguments: {} })
  const usage = JSON.parse(result.content[0].text)
  assert.equal(usage.searches, 0)
  assert.equal(usage.reads, 0)
  assert.match(usage.day, /^\d{4}-\d{2}-\d{2}$/)
})

test('URL externa falla antes de CDP y no consume lectura', async () => {
  const result = await request('tools/call', { name: 'elpais_read', arguments: { url: 'https://example.com/nota' } })
  assert.equal(result.isError, true)
  assert.match(result.content[0].text, /URL/)
  const status = await request('tools/call', { name: 'elpais_status', arguments: {} })
  assert.equal(JSON.parse(status.content[0].text).reads, 0)
})

test('consulta vacía y herramienta inexistente no tiran el servidor', async () => {
  const empty = await request('tools/call', { name: 'elpais_search', arguments: { query: '  ' } })
  assert.equal(empty.isError, true)
  const missing = await request('tools/call', { name: 'elpais_no_existe', arguments: {} })
  assert.equal(missing.isError, true)
  assert.deepEqual(await request('ping'), {})
})
