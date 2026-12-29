import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * «Fuentes y cobertura» es un popup en todos los directorios de avisos, no un enlace a la sección
 * del pie. Pedido del dueño (2026-12-07), al tocar el enlace en /venta-viviendas-uruguay: la
 * pantalla parpadeaba y la sección nunca se llegaba a leer, porque queda debajo de una lista que
 * carga más avisos mientras la página baja hacia ella.
 *
 * Cada directorio de la lista monta el enlace y el popup compartidos
 * (components/directory/CoverageLink.vue y CoverageDialog.vue). El enlace conserva el ancla de la
 * sección del pie, que sigue existiendo: sin JavaScript lleva a ella, y quien llega con ese ancla
 * en la URL ve el popup abierto.
 *
 * Un directorio de avisos nuevo se agrega acá. No están los que no reciben datos de sus fuentes
 * (las oportunidades de autos y de computadoras, los autos chocados y con deuda): un popup sin
 * nada que mostrar no explica nada.
 */
const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '')

const DIRECTORIES = [
  'components/rentals/Directory.vue',
  'components/property-sales/Directory.vue',
  'components/land/Directory.vue',
  'pages/autos-usados-uruguay/index.vue',
  'pages/motos-usadas-uruguay/index.vue',
  'components/computadoras/Directory.vue',
  'pages/componentes-pc-uruguay/index.vue',
  'pages/cortadoras-de-cesped-uruguay/index.vue',
  'pages/paneles-solares-uruguay/equipos.vue',
  'components/repuestos/Directory.vue',
  'components/contenedores/Page.vue',
  'components/tecnologia/Page.vue',
  'components/depositos/Page.vue',
  'components/equipar/Directorio.vue',
  'pages/oportunidades-inmobiliarias-uruguay.vue',
] as const

/**
 * La grilla de equipar la montan cuatro páginas y la sección del pie es de cada una: la grilla
 * elige el ancla por la vertical.
 */
const EQUIPAR_MOUNTS: Readonly<Record<string, string>> = Object.freeze({
  'pages/equipar-casa-uruguay/productos/index.vue': 'como-leer-title',
  'pages/equipar-casa-uruguay/productos/[categoria]/index.vue': 'como-leer-title',
  'pages/equipar-casa-uruguay/productos/[categoria]/[marca].vue': 'como-leer-title',
  'pages/monopatines-electricos-uruguay/index.vue': 'metodo-title',
  'pages/bicicletas-electricas-uruguay/index.vue': 'metodo-title',
})

// The opening tag, whole: a `=>` inside an attribute does not close it.
const tags = (text: string, name: string) =>
  [...text.matchAll(new RegExp(`<${name}\\b(?:=>|[^>])*>`, 'g'))].map(match => match[0])
const literalAnchor = (tag: string) => /\sanchor="([^"]+)"/.exec(tag)?.[1]

describe('«Fuentes y cobertura» como popup', () => {
  it.each(DIRECTORIES)('%s monta el enlace y el popup compartidos', file => {
    const text = read(file)
    expect(tags(text, 'DirectoryCoverageLink'), 'enlace').toHaveLength(1)
    expect(tags(text, 'DirectoryCoverageDialog'), 'popup').toHaveLength(1)
  })

  it.each(DIRECTORIES)('%s no deja un enlace suelto a su sección de cobertura', file => {
    // Un `href="#…"` o `to="#…"` a la sección: es justo lo que el popup reemplaza.
    expect(read(file)).not.toMatch(/\b(?:href|to)="#[^"]*(?:coverage|cobertura|fuentes)[^"]*"/i)
  })

  it.each(DIRECTORIES)('%s le da al enlace y al popup el ancla de una sección que existe', file => {
    const text = read(file)
    const link = tags(text, 'DirectoryCoverageLink')[0] ?? ''
    const dialog = tags(text, 'DirectoryCoverageDialog')[0] ?? ''
    const anchor = literalAnchor(link)
    if (anchor) {
      expect(literalAnchor(dialog), 'el popup lleva el mismo ancla').toBe(anchor)
      expect(text, `falta id="${anchor}"`).toContain(`id="${anchor}"`)
      return
    }
    // Sin ancla literal, los dos la toman de la misma expresión.
    const bound = /\s:anchor="([^"]+)"/.exec(link)?.[1]
    expect(bound, 'el enlace lleva un ancla').toBeTruthy()
    expect(/\s:anchor="([^"]+)"/.exec(dialog)?.[1], 'el popup lleva el mismo ancla').toBe(bound)
  })

  it('la grilla de equipar apunta a la sección del pie de cada página que la monta', () => {
    const grid = read('components/equipar/Directorio.vue')
    for (const [page, anchor] of Object.entries(EQUIPAR_MOUNTS)) {
      const text = read(page)
      expect(text, page).toContain('<EquiparDirectorio')
      expect(text, `${page}: falta id="${anchor}"`).toContain(`id="${anchor}"`)
      expect(grid, anchor).toContain(`'${anchor}'`)
    }
  })

  it('el enlace sigue siendo un enlace y el popup se abre al llegar con el ancla', () => {
    // Sin JavaScript el enlace lleva a la sección del pie; con el ancla en la URL, el popup abre.
    expect(read('components/directory/CoverageLink.vue')).toContain(':href="`#${anchor}`"')
    expect(read('components/directory/CoverageDialog.vue')).toMatch(/location\.hash/)
  })
})
