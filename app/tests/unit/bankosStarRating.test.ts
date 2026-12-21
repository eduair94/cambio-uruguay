import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// La fila de un local bien puntuado sin cantidad de opiniones llevaba una «★» sola: el
// «Mejor puntuado» estaba sólo en el aria-label, y quien mira la lista no sabía qué era
// (21/12/2026). La estrella va siempre con la nota.
describe('la estrella de la lista de descuentos lleva la nota', () => {
  const page = readFileSync(
    fileURLToPath(new URL('../../pages/descuentos-con-tarjeta-uruguay/index.vue', import.meta.url)),
    'utf8'
  )
  const template = page.slice(0, page.indexOf('<script'))

  it('cada «★» visible va seguida de un número', () => {
    const stars = template.match(/class="comercio-star"[^>]*>★<\/span\s*>[^<]*/g) ?? []
    expect(stars.length).toBeGreaterThan(0)
    for (const star of stars) expect(star).toMatch(/\{\{\s*(reviewsLabel|ratingLabel)\(/)
  })

  it('ninguna estrella explica su sentido sólo a un lector de pantalla', () => {
    expect(template).not.toContain('aria-label="Mejor puntuado"')
  })
})
