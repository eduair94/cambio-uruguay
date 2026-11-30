import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * `<TableTools>` le da búsqueda, filtros y orden a UNA tabla, la que envuelve: lee sus celdas ya
 * dibujadas (components/TableTools.vue). Dos formas de usarlo mal no fallan en ningún lado y dejan
 * una barra que no hace nada, o que hace algo sobre la tabla equivocada:
 *
 * - envolver algo que no tiene tabla (o dejarla afuera al mover un bloque);
 * - envolver dos tablas: la barra sólo ve la primera.
 */
const USE = /<TableTools\b[^>]*>([\s\S]*?)<\/TableTools>/g
const TABLE = /<(?:VTable|VDataTable|table)\b/g

function misuses(source: string): string[] {
  const found: string[] = []
  for (const match of source.matchAll(USE)) {
    const tables = match[1]!.match(TABLE)?.length ?? 0
    if (tables === 1) continue
    const line = source.slice(0, match.index).split('\n').length
    found.push(`${line}: ${tables} tables inside`)
  }
  return found
}

const files = await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })

describe('TableTools wraps exactly one table', () => {
  it('recognizes a wrapper with no table and one with two', () => {
    expect(misuses('<TableTools><p>nada</p></TableTools>')).toEqual(['1: 0 tables inside'])
    expect(misuses('<TableTools>\n<VTable></VTable>\n<table></table>\n</TableTools>')).toHaveLength(
      1
    )
  })

  it('accepts one table, with or without a label', () => {
    expect(
      misuses('<TableTools label="las tasas"><VTable class="x"></VTable></TableTools>')
    ).toEqual([])
    expect(misuses('<TableTools>\n  <table>\n  </table>\n</TableTools>')).toEqual([])
  })

  it('is used somewhere (vacuity guard)', () => {
    const used = files.filter(file => readFileSync(file, 'utf8').includes('<TableTools'))
    expect(used.length).toBeGreaterThan(5)
  })

  it('no page wraps anything but one table', () => {
    const offenders = files.flatMap(file =>
      misuses(readFileSync(file, 'utf8')).map(
        hit => `${relative(appRoot, file).replaceAll('\\', '/')}:${hit}`
      )
    )
    expect(offenders).toEqual([])
  })
})
