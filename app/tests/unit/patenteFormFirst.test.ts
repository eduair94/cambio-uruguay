import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * En un teléfono el formulario de /calculadora-de-patente-uruguay arrancaba a 1.100 px, debajo de un
 * aviso de ocho renglones (Clarity 21–23/12/2026: dos de cada tres sesiones con toques perdidos y
 * salida hacia el SUCIVE). El aviso explica el campo «aforo», así que va después del formulario.
 */
const page = readFileSync(
  join(__dirname, '..', '..', 'pages', 'calculadora-de-patente-uruguay.vue'),
  'utf8'
)

describe('calculadora de patente: primero la calculadora', () => {
  it('el encabezado no lleva avisos y el del aforo sigue al formulario', () => {
    expect(page.slice(page.indexOf('<header'), page.indexOf('</header>'))).not.toContain('<VAlert')
    const note = page.indexOf('La fórmula es pública')
    expect(note).toBeGreaterThan(page.indexOf('</form>'))
    expect(note).toBeLessThan(page.indexOf('data-testid="patente-result"'))
  })
})
