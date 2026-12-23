import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LIMITS = { search: 10, read: 30 }
const FIELDS = { search: 'searches', read: 'reads' }
const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' })
const sleep = new Int32Array(new SharedArrayBuffer(4))

function usageFile() {
  return process.env.ELPAIS_USAGE_FILE || join(dirname(fileURLToPath(import.meta.url)), '..', '.data', 'usage.json')
}

function day(now) {
  return DAY_FORMAT.format(now ?? new Date())
}

function blank(now) {
  return { day: day(now), searches: 0, reads: 0 }
}

function readCurrent(now) {
  const empty = blank(now)
  try {
    const saved = JSON.parse(readFileSync(usageFile(), 'utf8'))
    if (saved.day !== empty.day) return empty
    return {
      day: empty.day,
      searches: Number.isInteger(saved.searches) && saved.searches >= 0 ? saved.searches : 0,
      reads: Number.isInteger(saved.reads) && saved.reads >= 0 ? saved.reads : 0,
    }
  } catch { return empty }
}

function withLock(task) {
  const file = usageFile()
  mkdirSync(dirname(file), { recursive: true })
  const lock = `${file}.lock`
  let acquired = false
  for (let tries = 0; tries < 500 && !acquired; tries++) {
    try { mkdirSync(lock); acquired = true } catch (error) {
      if (error.code !== 'EEXIST') throw error
      if (tries > 100) {
        try { if (Date.now() - Number(readFileSync(`${lock}.time`, 'utf8')) > 10_000) rmSync(lock, { recursive: true, force: true }) } catch { /* another process owns the lock */ }
      }
      Atomics.wait(sleep, 0, 0, 10)
    }
  }
  if (!acquired) throw new Error('no se pudo reservar el contador de El País')
  writeFileSync(`${lock}.time`, String(Date.now()))
  try { return task() } finally {
    try { rmSync(lock, { recursive: true, force: true }) } finally { rmSync(`${lock}.time`, { force: true }) }
  }
}

function writeCurrent(value) {
  const file = usageFile()
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, JSON.stringify(value) + '\n')
  renameSync(temporary, file)
}

export function readUsage(now) {
  return readCurrent(now)
}

export function consumeUsage(kind, now) {
  if (!Object.hasOwn(LIMITS, kind)) throw new Error('tipo de consumo desconocido')
  return withLock(() => {
    const current = readCurrent(now)
    const field = FIELDS[kind]
    if (current[field] >= LIMITS[kind]) throw new Error(`tope diario de ${kind === 'search' ? 'búsquedas' : 'lecturas'} de El País`)
    current[field]++
    writeCurrent(current)
    return current
  })
}
