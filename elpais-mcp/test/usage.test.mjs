import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { consumeUsage, readUsage } from '../lib/usage.mjs'

function freshFile() {
  process.env.ELPAIS_USAGE_FILE = join(mkdtempSync(join(tmpdir(), 'elpais-usage-')), 'usage.json')
  return process.env.ELPAIS_USAGE_FILE
}

test('archivo nuevo empieza en cero y respeta 10 búsquedas y 30 lecturas', () => {
  freshFile()
  const now = new Date('2026-12-23T12:00:00Z')
  assert.deepEqual(readUsage(now), { day: '2026-12-23', searches: 0, reads: 0 })
  for (let i = 0; i < 10; i++) consumeUsage('search', now)
  assert.throws(() => consumeUsage('search', now), /tope diario de búsquedas/)
  for (let i = 0; i < 30; i++) consumeUsage('read', now)
  assert.throws(() => consumeUsage('read', now), /tope diario de lecturas/)
  assert.deepEqual(readUsage(now), { day: '2026-12-23', searches: 10, reads: 30 })
})

test('el contador cambia con el día de Montevideo, no con UTC', () => {
  freshFile()
  const before = consumeUsage('search', new Date('2026-12-23T02:00:00Z'))
  assert.equal(before.day, '2026-12-22')
  const after = consumeUsage('search', new Date('2026-12-23T04:00:00Z'))
  assert.deepEqual(after, { day: '2026-12-23', searches: 1, reads: 0 })
})

test('el sello del cerrojo no queda después de consumir', () => {
  const file = freshFile()
  consumeUsage('search', new Date('2026-12-23T12:00:00Z'))
  assert.equal(existsSync(`${file}.lock.time`), false)
})

test('llamadas concurrentes comparten el archivo sin perder consumos', async () => {
  freshFile()
  const now = new Date('2026-12-23T12:00:00Z')
  await Promise.all(Array.from({ length: 8 }, async () => {
    consumeUsage('search', now)
    consumeUsage('read', now)
  }))
  assert.deepEqual(readUsage(now), { day: '2026-12-23', searches: 8, reads: 8 })
})
