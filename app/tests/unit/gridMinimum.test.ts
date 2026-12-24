import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * El mínimo de una columna `auto-fit`/`auto-fill` es un piso que el navegador no baja nunca: con
 * `minmax(330px, 1fr)` en un teléfono de 360 px (304 útiles) cada tarjeta de equipar la casa salía
 * 26 px por fuera del margen, sin scroll que lo delatara (2026-12-23). `min(100%, 330px)` da lo mismo
 * donde la columna entra y la deja del ancho disponible donde no.
 */
const APP = join(__dirname, '..', '..')
const ROOTS = ['assets', 'components', 'layouts', 'pages']
/** Lo que queda dentro de una tarjeta en una pantalla de 320 px. */
const PHONE_PX = 200

const AUTO_COLUMN = /repeat\(\s*auto-(?:fit|fill)\s*,\s*minmax\(([^,]+),/g

function styleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return styleFiles(full)
    return /\.(?:vue|css|scss)$/.test(entry.name) ? [full] : []
  })
}

/** Ancho en px de un mínimo escrito a secas; `null` si es una expresión (`min(…)`, `var(…)`). */
function barePx(minimum: string): number | null {
  const match = /^([\d.]+)(px|rem)$/.exec(minimum)
  if (!match) return null
  return Number(match[1]) * (match[2] === 'rem' ? 16 : 1)
}

function bareMinimums(css: string): string[] {
  return Array.from(css.matchAll(AUTO_COLUMN), ([, minimum]) => (minimum ?? '').trim()).filter(
    minimum => (barePx(minimum) ?? 0) >= PHONE_PX
  )
}

describe('mínimo de las columnas automáticas', () => {
  it('reconoce el piso fijo y deja pasar el que tiene tope', () => {
    expect(bareMinimums('repeat(auto-fill, minmax(330px, 1fr))')).toEqual(['330px'])
    expect(bareMinimums('repeat(\n  auto-fit,\n  minmax(20rem, 1fr)\n)')).toEqual(['20rem'])
    expect(bareMinimums('repeat(auto-fill, minmax(min(100%, 330px), 1fr))')).toEqual([])
    expect(bareMinimums('repeat(auto-fill, minmax(150px, 1fr))')).toEqual([])
  })

  it('ninguna grilla pide una columna más ancha que el teléfono', () => {
    const files = ROOTS.flatMap(root => styleFiles(join(APP, root)))
    const bad = files.flatMap(file =>
      bareMinimums(readFileSync(file, 'utf8')).map(
        minimum => `${relative(APP, file).replace(/\\/g, '/')}: ${minimum}`
      )
    )
    expect(files.length).toBeGreaterThan(300)
    expect(bad, 'escribí minmax(min(100%, <px>), 1fr)').toEqual([])
  })
})
