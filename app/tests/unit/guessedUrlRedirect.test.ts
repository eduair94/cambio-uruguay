// Cada ruta de acá salió de GA4 (título «Página no encontrada», 28 días al 2026-12-09): eran 404
// con visitas reales. El destino tiene que existir, o el 301 sólo mueve el 404 de lugar.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUESSED_URL_ALIASES, guessedUrlRedirect } from '../../utils/guessedUrl'

const pageExists = (route: string) => {
  const base = resolve(__dirname, '../../pages', `.${route}`)
  return existsSync(`${base}.vue`) || existsSync(resolve(base, 'index.vue'))
}

describe('guessedUrlRedirect', () => {
  it('quita la puntuación que un chat o una oración deja pegada al enlace', () => {
    expect(guessedUrlRedirect('/autos-usados-uruguay),')).toBe('/autos-usados-uruguay')
    expect(guessedUrlRedirect('/autos-usados-uruguay)')).toBe('/autos-usados-uruguay')
    expect(guessedUrlRedirect('/evolucion-precio-alquileres-uruguay.')).toBe(
      '/evolucion-precio-alquileres-uruguay'
    )
    expect(guessedUrlRedirect('/apps-hechas-en-uruguay).')).toBe('/apps-hechas-en-uruguay')
    expect(guessedUrlRedirect('/franquicia-aduana-uruguay%29%2C')).toBe(
      '/franquicia-aduana-uruguay'
    )
  })

  it('corta un enlace Markdown roto en el `](`', () => {
    expect(
      guessedUrlRedirect(
        '/precios-de-supermercado-uruguay](https://cambio-uruguay.com/precios-de-supermercado-uruguay'
      )
    ).toBe('/precios-de-supermercado-uruguay')
    expect(
      guessedUrlRedirect('/precios-de-supermercado-uruguay%5D(https://cambio-uruguay.com/x')
    ).toBe('/precios-de-supermercado-uruguay')
  })

  it('manda los alias a la ruta que existe', () => {
    expect(guessedUrlRedirect('/alquileres')).toBe('/alquileres-uruguay')
    expect(guessedUrlRedirect('/alquileres-en-uruguay')).toBe('/alquileres-uruguay')
    expect(guessedUrlRedirect('/herramientas/calculadora-de-sueldo-liquido')).toBe(
      '/herramientas/calculadora-sueldo-liquido'
    )
  })

  it('cada alias apunta a una página que existe', () => {
    for (const target of new Set(Object.values(GUESSED_URL_ALIASES))) {
      expect(pageExists(target), target).toBe(true)
    }
  })

  it('/alquiler/<departamento> sin barrio va al directorio filtrado por ese departamento', () => {
    expect(guessedUrlRedirect('/alquiler/montevideo')).toBe(
      '/alquileres-uruguay?department=Montevideo'
    )
    expect(guessedUrlRedirect('/alquiler/maldonado')).toBe(
      '/alquileres-uruguay?department=Maldonado'
    )
    expect(guessedUrlRedirect('/alquiler/rio-negro', '?x=1')).toBe(
      '/alquileres-uruguay?department=R%C3%ADo+Negro&x=1'
    )
    // Un departamento que no existe no se adivina; el barrio sí existe como página propia.
    expect(guessedUrlRedirect('/alquiler/narnia')).toBeNull()
    expect(guessedUrlRedirect('/alquiler/montevideo/pocitos')).toBeNull()
  })

  it('conserva el prefijo de idioma y la query', () => {
    expect(guessedUrlRedirect('/en/alquileres')).toBe('/en/alquileres-uruguay')
    expect(guessedUrlRedirect('/pt/autos-usados-uruguay).', '?q=1')).toBe(
      '/pt/autos-usados-uruguay?q=1'
    )
  })

  it('no toca rutas canónicas, técnicas ni la raíz', () => {
    for (const path of [
      '/',
      '/alquileres-uruguay',
      '/emprendimientos-de-instagram-uruguay/cuenta/melaniaspa.uy',
      '/sitemap.xml',
      '/api/rates.',
      '/_nuxt/abc.js',
      '/en',
      '/en/',
    ]) {
      expect(guessedUrlRedirect(path), path).toBeNull()
    }
  })
})
