// /cotizacion/oro (12/12/2026): las búsquedas que traen la página preguntan por el GRAMO (18k, 24k),
// y la tabla del gramo estaba al final, después de la tabla por casa (cuatro filas iguales).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const APP = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(APP, path), 'utf8')

describe('cotización del oro: el precio por gramo va primero', () => {
  const page = read('pages/cotizacion/[moneda].vue')

  it('la tabla del gramo está antes de la tabla por casa', () => {
    const grams = page.indexOf('data-testid="cotizacion-gold-grams"')
    const quotes = page.indexOf('data-testid="cotizacion-quotes"')
    expect(grams).toBeGreaterThan(-1)
    expect(quotes).toBeGreaterThan(grams)
  })

  it('y sigue después del estado de carga, porque depende de la cotización', () => {
    const loading = page.indexOf('<LoadingState')
    const grams = page.indexOf('data-testid="cotizacion-gold-grams"')
    expect(grams).toBeGreaterThan(loading)
  })
})
