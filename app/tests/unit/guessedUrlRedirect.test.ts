// Cada ruta de acá salió de GA4 (título «Página no encontrada», 28 días al 2026-12-09): eran 404
// con visitas reales. El destino tiene que existir, o el 301 sólo mueve el 404 de lugar.
import { existsSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUESSED_URL_ALIASES, guessedUrlRedirect } from '../../utils/guessedUrl'

const pageExists = (route: string) => {
  const base = resolve(__dirname, '../../pages', `.${route}`)
  if (existsSync(`${base}.vue`) || existsSync(resolve(base, 'index.vue'))) return true
  // `/cotizacion/euro` la sirve `pages/cotizacion/[moneda].vue`.
  const parent = dirname(base)
  return existsSync(parent) && readdirSync(parent).some(f => /^\[[^\]]+\]\.vue$/.test(f))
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

  it('saca el prefijo /es: el español no lo lleva y toda ruta /es/... era 404', () => {
    expect(guessedUrlRedirect('/es/equipar-casa-uruguay/productos/cocina')).toBe(
      '/equipar-casa-uruguay/productos/cocina'
    )
    expect(guessedUrlRedirect('/es')).toBe('/')
    expect(guessedUrlRedirect('/es/')).toBe('/')
    expect(guessedUrlRedirect('/ES/alquileres-uruguay', '?page=2')).toBe(
      '/alquileres-uruguay?page=2'
    )
    // Con el prefijo fuera siguen valiendo las demás reglas, en un solo salto.
    expect(guessedUrlRedirect('/es/alquileres')).toBe('/alquileres-uruguay')
    expect(guessedUrlRedirect('/es/autos-usados-uruguay),')).toBe('/autos-usados-uruguay')
    expect(guessedUrlRedirect('/es/api/rates')).toBeNull()
    // Una ruta que sólo EMPIEZA con «es» no es un prefijo.
    expect(guessedUrlRedirect('/estadisticas-del-sitio')).toBeNull()
  })

  it('manda los alias agregados el 2026-12-10 y /marca/<slug> a su directorio', () => {
    expect(guessedUrlRedirect('/euro')).toBe('/cotizacion/euro')
    expect(guessedUrlRedirect('/alquileres-uruguay/zonas')).toBe('/barrios-alquileres-uruguay')
    expect(guessedUrlRedirect('/guias/garantia-de-alquiler')).toBe(
      '/guias/garantias-de-alquiler-uruguay'
    )
    expect(guessedUrlRedirect('/guias/como-leer-una-cotizacion')).toBe(
      '/guias/como-leer-cotizacion-dolar'
    )
    expect(guessedUrlRedirect('/marca/meat-boss')).toBe(
      '/descuentos-con-tarjeta-uruguay/marca/meat-boss'
    )
    expect(guessedUrlRedirect('/en/marca/geant')).toBe(
      '/en/descuentos-con-tarjeta-uruguay/marca/geant'
    )
    expect(guessedUrlRedirect('/descuentos-con-tarjeta-uruguay/marca/geant')).toBeNull()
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

  it('lleva `/autos-usados-uruguay/hasta-<monto>` a la página del tope o al directorio filtrado', () => {
    // GA4, 2026-11-24: llegó desde chatgpt.com y era un 404.
    expect(guessedUrlRedirect('/autos-usados-uruguay/hasta-6000', '?utm_source=chatgpt.com')).toBe(
      '/autos-usados-uruguay/hasta-6000-dolares?utm_source=chatgpt.com'
    )
    expect(guessedUrlRedirect('/autos-usados-uruguay/hasta-8000')).toBe(
      '/autos-usados-uruguay?priceMax=8000'
    )
    expect(guessedUrlRedirect('/autos-usados-uruguay/hasta-8000-usd', '?q=1')).toBe(
      '/autos-usados-uruguay?priceMax=8000&q=1'
    )
    expect(guessedUrlRedirect('/pt/autos-usados-uruguay/hasta-10000')).toBe(
      '/pt/autos-usados-uruguay/hasta-10000-dolares'
    )
    // La página real del tope no se toca.
    expect(guessedUrlRedirect('/autos-usados-uruguay/hasta-6000-dolares')).toBeNull()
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
