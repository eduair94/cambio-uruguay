import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

/**
 * La CAJA de un control, no sólo su texto (DESIGN.md, Buttons → Box).
 *
 * El 23/12/2026 un arreglo de relleno alineó el texto de «Filtros aplicados» y dejó la caja 16 px
 * fuera de la columna y con el ancho del texto, que cambiaba al tocarla. En reposo un botón de texto
 * no tiene fondo y no se ve; en el teléfono el fondo queda pintado después del toque.
 */
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = (file: string) => readFileSync(resolve(appRoot, file), 'utf8')
const files = await glob('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })
const name = (file: string) => relative(appRoot, file).replace(/\\/g, '/')

/** Las etiquetas de apertura de un componente, enteras (un `>` dentro de comillas no la cierra). */
const tags = (source: string, component: string) =>
  Array.from(
    source.matchAll(new RegExp(`<${component}\\b(?:"[^"]*"|[^">])*>`, 'g')),
    ([tag]) => tag
  )

/** Abre y cierra algo, y su caja sale de la columna a medida del rótulo. */
const loose = (source: string) =>
  tags(source, 'VBtn').filter(
    tag => /:aria-expanded=/.test(tag) && /class="[^"]*cu-btn-flush/.test(tag)
  )

/** Rótulos fijos de dos o tres palabras, solos en su renglón. Uno nuevo: caja a lo ancho. */
const SHORT_LABEL = [
  'components/PwaInstallAction.vue',
  'components/directory/QuickView.vue',
  'components/property/Description.vue',
  'components/property/PhotoGrid.vue',
]

/** Sin velo, Vuetify cierra el diálogo con cualquier toque fuera de su caja. */
const closesFromAbove = (source: string) =>
  tags(source, 'VDialog').filter(tag => {
    const scrim = /:scrim="([^"]*)"/.exec(tag)?.[1] ?? 'true'
    return /false|!|\?/.test(scrim) && !/\bpersistent\b/.test(tag)
  })

describe('la caja de un control no se mueve ni sale de la columna', () => {
  it('reconoce el defecto', () => {
    expect(loose('<VBtn class="a cu-btn-flush" :aria-expanded="x > 1">')).toHaveLength(1)
    expect(loose('<VBtn class="a" :aria-expanded="open">')).toEqual([])
    expect(closesFromAbove('<VDialog :scrim="!compact">')).toHaveLength(1)
    expect(closesFromAbove('<VDialog :scrim="false">')).toHaveLength(1)
    expect(closesFromAbove('<VDialog :scrim="!compact" :persistent="compact">')).toEqual([])
    expect(closesFromAbove('<VDialog :scrim-opacity="0.86">')).toEqual([])
  })

  it('un botón que despliega algo no usa `cu-btn-flush`, salvo los de rótulo corto', () => {
    const found = files.filter(file => loose(readFileSync(file, 'utf8')).length).map(name)
    expect(found.sort()).toEqual(SHORT_LABEL)
  })

  it('«Filtros aplicados» ocupa la columna, plegado y abierto, con la flecha en su lugar', () => {
    const rule = /\.filter-chips > \.filter-chips__summary \{([^}]*)\}/.exec(
      read('components/directory/FilterChips.vue')
    )![1]!
    expect(rule).toContain('width: 100%')
    expect(rule).toContain('grid-template-columns: minmax(0, 1fr) auto')
    expect(rule).not.toContain('margin')
  })

  it('en una pantalla táctil el fondo de `hover` no queda pintado después del toque', () => {
    expect(read('assets/css/legacy-vuetify.css')).toMatch(
      /@media \(hover: none\) \{\s*\.v-btn:hover:not\([^{]*> \.v-btn__overlay \{\s*opacity: 0;/
    )
  })
})

describe('tocar un popup no cierra el que está debajo', () => {
  it('un diálogo sin velo es `persistent`', () => {
    const found = files.filter(file => closesFromAbove(readFileSync(file, 'utf8')).length).map(name)
    expect(found).toEqual([])
  })
})
