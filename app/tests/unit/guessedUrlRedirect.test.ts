// Cada ruta de acá salió de GA4 (título «Página no encontrada», 28 días al 2026-12-09): eran 404
// con visitas reales. El destino tiene que existir, o el 301 sólo mueve el 404 de lugar.
import { existsSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUESSED_URL_ALIASES, guessedUrlRedirect } from '../../utils/guessedUrl'

const pageExists = (route: string) => {
  const base = resolve(__dirname, '../../pages', `.${route}`)
  if (existsSync(`${base}.vue`) || existsSync(resolve(base, 'index.vue'))) return true
  // `/cotizacion/euro` la sirve `pages/cotizacion/[moneda].vue`; `/negocios-uruguay/dentistas`, la
  // carpeta `pages/negocios-uruguay/[rubro]/` con su `index.vue`.
  const parent = dirname(base)
  return (
    existsSync(parent) &&
    readdirSync(parent).some(
      f =>
        /^\[[^\]]+\]\.vue$/.test(f) ||
        (/^\[[^\]]+\]$/.test(f) && existsSync(resolve(parent, f, 'index.vue')))
    )
  )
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

  it('contesta las direcciones cortas que daban 404 (28/12/2026)', () => {
    expect(guessedUrlRedirect('/cotizacion/prex')).toBe('/casa/prex')
    expect(guessedUrlRedirect('/couriers-uruguay/soycourier')).toBe('/couriers-uruguay/soy-courier')
    expect(guessedUrlRedirect('/descuentos')).toBe('/descuentos-con-tarjeta-uruguay')
    expect(guessedUrlRedirect('/pt/ui/')).toBe('/pt/indicadores/unidad-indexada')
  })

  it('los terrenos sin zona van al directorio, y una zona no se toca', () => {
    expect(guessedUrlRedirect('/terrenos-en-venta')).toBe('/terrenos-en-venta-uruguay')
    expect(guessedUrlRedirect('/pt/terrenos-en-venta/', '?tipo=chacra')).toBe(
      '/pt/terrenos-en-venta-uruguay?tipo=chacra'
    )
    expect(guessedUrlRedirect('/terrenos-en-venta/punta-del-diablo')).toBeNull()
  })

  it('«<moneda>-hoy» va a la cotización de esa moneda, como /dolar-hoy', () => {
    expect(guessedUrlRedirect('/autos-0-km')).toBe('/autos-0km-uruguay')
    expect(guessedUrlRedirect('/autos-0-km-uruguay')).toBe('/autos-0km-uruguay')
    expect(guessedUrlRedirect('/autos-0km')).toBe('/autos-0km-uruguay')
    expect(guessedUrlRedirect('/indicadores/ur')).toBe('/indicadores/unidad-reajustable')
    expect(guessedUrlRedirect('/seguro-de-paro')).toBe('/seguro-de-paro-uruguay')
    expect(guessedUrlRedirect('/autos-0km-uruguay')).toBeNull()
    expect(guessedUrlRedirect('/real-hoy')).toBe('/cotizacion/real')
    expect(guessedUrlRedirect('/euro-hoy')).toBe('/cotizacion/euro')
    expect(guessedUrlRedirect('/en/peso-argentino-hoy')).toBe('/en/cotizacion/peso-argentino')
    expect(guessedUrlRedirect('/dolar-hoy')).toBeNull()
  })

  it('el nombre corto o en plural va a la página que existe', () => {
    expect(guessedUrlRedirect('/planes-antel')).toBe('/planes-antel-uruguay')
    expect(guessedUrlRedirect('/becas-uruguay')).toBe('/becas-para-estudiar-uruguay')
    expect(guessedUrlRedirect('/cotizacion/dolares')).toBe('/cotizacion/usd')
    expect(guessedUrlRedirect('/cotizacion/reales')).toBe('/cotizacion/real')
    expect(guessedUrlRedirect('/cotizacion/usd')).toBeNull()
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
    // Con página propia del departamento, a ella; en otro idioma esa página no existe.
    expect(guessedUrlRedirect('/alquiler/montevideo')).toBe('/alquileres-uruguay/montevideo')
    expect(guessedUrlRedirect('/alquiler/maldonado', '?x=1')).toBe(
      '/alquileres-uruguay/maldonado?x=1'
    )
    expect(guessedUrlRedirect('/en/alquiler/maldonado')).toBe(
      '/en/alquileres-uruguay?department=Maldonado'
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

describe('guessedUrlRedirect: el directorio de repuestos', () => {
  it('/repuestos va al directorio, con su idioma, y el directorio no se toca', () => {
    expect(guessedUrlRedirect('/repuestos')).toBe('/repuestos-de-autos-uruguay')
    expect(guessedUrlRedirect('/pt/repuestos/')).toBe('/pt/repuestos-de-autos-uruguay')
    expect(guessedUrlRedirect('/repuestos-de-autos-uruguay')).toBeNull()
  })
})

describe('guessedUrlRedirect: rubros y bancos de descuentos escritos a mano', () => {
  const D = '/descuentos-con-tarjeta-uruguay'

  it('un rubro en singular, con tilde o por su primera palabra va al rubro', () => {
    expect(guessedUrlRedirect(`${D}/rubro/farmacia`)).toBe(`${D}/rubro/farmacias`)
    expect(guessedUrlRedirect(`${D}/rubro/librer%C3%ADa`)).toBe(`${D}/rubro/librerias-y-papelerias`)
    expect(guessedUrlRedirect(`${D}/rubro/combustible`)).toBe(`${D}/rubro/combustible-y-vehiculos`)
    expect(guessedUrlRedirect(`${D}/rubro/supermercado`, '?x=1')).toBe(
      `${D}/rubro/supermercados?x=1`
    )
    expect(guessedUrlRedirect(`/pt${D}/rubro/optica`)).toBe(`/pt${D}/rubro/opticas`)
  })

  it('un rubro exacto o uno que no se parece a ninguno no se toca', () => {
    expect(guessedUrlRedirect(`${D}/rubro/farmacias`)).toBeNull()
    expect(guessedUrlRedirect(`${D}/rubro/zzz`)).toBeNull()
    expect(guessedUrlRedirect(`${D}/rubro/%E0%A4%A`)).toBeNull()
  })

  it('un banco escrito sin guiones va a su página; uno exacto o una subruta no', () => {
    expect(guessedUrlRedirect(`${D}/mercadopago`)).toBe(`${D}/mercado-pago`)
    expect(guessedUrlRedirect(`${D}/clubelpais`)).toBe(`${D}/club-el-pais`)
    expect(guessedUrlRedirect(`${D}/mercado-pago`)).toBeNull()
    expect(guessedUrlRedirect(`${D}/itau`)).toBeNull()
    expect(guessedUrlRedirect(`${D}/cerca-de-mi`)).toBeNull()
  })

  it('el rubro sin /rubro/ delante también va al rubro (replay del 31/12/2026)', () => {
    expect(guessedUrlRedirect(`${D}/librerias`)).toBe(`${D}/rubro/librerias-y-papelerias`)
    expect(guessedUrlRedirect(`${D}/farmacias`)).toBe(`${D}/rubro/farmacias`)
    for (const page of ['marca', 'rubro', 'local', 'cerca-de-mi', 'scotiabank', 'zzz'])
      expect(guessedUrlRedirect(`${D}/${page}`), page).toBeNull()
  })

  it('el indicador de inflación, que no existe, va a la calculadora', () => {
    expect(guessedUrlRedirect('/indicadores/inflacion')).toBe('/herramientas/calculadora-inflacion')
    expect(guessedUrlRedirect('/pt/indicadores/ipc')).toBe('/pt/herramientas/calculadora-inflacion')
    expect(guessedUrlRedirect('/indicadores/unidad-indexada')).toBeNull()
  })
})

describe('guessedUrlRedirect: una tilde en la dirección', () => {
  it('se saca del primer tramo, con su idioma y su query', () => {
    expect(guessedUrlRedirect('/tarjetas-de-d%C3%A9bito-uruguay')).toBe(
      '/tarjetas-de-debito-uruguay'
    )
    expect(guessedUrlRedirect('/en/tarjetas-de-d%c3%a9bito-uruguay', '?a=1')).toBe(
      '/en/tarjetas-de-debito-uruguay?a=1'
    )
    expect(guessedUrlRedirect('/inflaci%C3%B3n')).toBe('/herramientas/calculadora-inflacion')
  })

  it('no toca otro tramo, otro alfabeto ni una codificación rota', () => {
    expect(guessedUrlRedirect('/sucursales/brou/paysand%C3%BA')).toBeNull()
    expect(guessedUrlRedirect('/%D0%BA%D1%83%D1%80%D1%81')).toBeNull()
    expect(guessedUrlRedirect('/%C3%28')).toBeNull()
  })

  it('nunca manda a otro sitio', () => {
    for (const path of [
      '/es//example.com',
      '//example.com)',
      '/es/\\example.com',
      '/es/es//example.com',
      '/es///example.com',
    ])
      expect(guessedUrlRedirect(path), path).toBeNull()
  })
})
