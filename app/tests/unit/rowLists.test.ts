import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Dos reglas aprobadas por el dueño el 2026-12-03 (DESIGN.md, «Rows», «Deleting»):
 *
 * - Tres o más enlaces seguidos son una lista de filas (`RowList`), no botones de distinto ancho
 *   apilados: así cerraban unas 70 guías, con botones de 28 px de alto.
 * - El rojo es de borrar (`danger`, `danger-ink`) y el naranja `error` es de los errores: un botón
 *   nunca es `color="error"` para borrar.
 */
const APP = join(__dirname, '..', '..')

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

const files = ['components', 'pages'].flatMap(dir =>
  vueFiles(join(APP, dir)).map(file => ({
    file: relative(APP, file).replace(/\\/g, '/'),
    source: readFileSync(file, 'utf8'),
  }))
)

/** Categorías y filtros: se eligen, no se leen como lista. */
const CATEGORY_BUTTONS = new Set([
  'pages/autos-usados-uruguay/index.vue',
  'pages/equipar-casa-uruguay/mi-lista.vue',
  'pages/equipar-casa-uruguay/productos/index.vue',
  'pages/equipar-casa-uruguay/productos/[categoria]/index.vue',
  'pages/comparativas/[familia]/[par].vue',
  // Tres acciones sobre lo mismo (npm, código, buscar), no páginas para seguir leyendo.
  'components/McpConfigCard.vue',
])

/** Un `<div class="d-flex flex-wrap ga-2">` cuyos hijos son todos VBtn y todos enlaces. */
function stackedLinks(source: string): number {
  let found = 0
  for (const block of source.split('<div class="d-flex flex-wrap ga-').slice(1)) {
    const inner = block.slice(block.indexOf('>') + 1, block.indexOf('</div>'))
    if (!inner.trimStart().startsWith('<VBtn')) continue
    const buttons = inner.split('<VBtn').slice(1)
    const tonal = buttons.every(
      button => /variant="(?:tonal|outlined)"/.test(button) && /\s:?(?:to|href)="/.test(button)
    )
    if (tonal && (buttons.length > 2 || inner.includes('v-for='))) found++
  }
  return found
}

describe('listas de filas', () => {
  it('las encuentra', () => {
    expect(files.filter(({ source }) => source.includes('<RowList')).length).toBeGreaterThan(45)
  })

  it('tres o más enlaces seguidos no son botones apilados', () => {
    const bad = files
      .filter(({ file }) => !CATEGORY_BUTTONS.has(file))
      .filter(({ source }) => stackedLinks(source) > 0)
      .map(({ file }) => file)
    expect(bad).toEqual([])
  })

  it('una lista de filas no va dentro de una tarjeta: serían dos marcos', () => {
    const bad = files.filter(({ source }) =>
      /<VCard(?:\s[^>]*)?>\s*(?:<h[2-4][^>]*>[^<]*<\/h[2-4]>\s*)?<RowList/.test(source)
    )
    expect(bad.map(({ file }) => file)).toEqual([])
  })
})

describe('los bloques del pie que dibuja el layout', () => {
  // Hasta el 2026-12-21 eran cinco aspectos en una pantalla: tarjeta, pastillas de distinto ancho,
  // barra plegable, términos con comas y tarjetas con rótulo en mayúsculas.
  it.each(['DirectorioAnalisis', 'TemaVecinos', 'RelatedPages'])(
    '%s es una lista de filas dentro del mismo bloque',
    name => {
      const source = files.find(({ file }) => file === `components/${name}.vue`)!.source
      expect(source).toContain('<LinkRows')
      expect(source).toMatch(/<nav[^>]*class="[^"]*\bcu-tail-block\b/)
      expect(source).toContain('cu-block-title')
      expect(source).not.toMatch(/<(?:VCard|VCol|CollapsibleSection)\b/)
    }
  )

  it('la fila es un enlace común: ni NuxtLink ni VListItem por cada una', () => {
    const row = files.find(({ file }) => file === 'components/LinkRowList.vue')!.source
    expect(row).toMatch(/<a :href="item\.href"/)
    expect(row).not.toMatch(/<(?:NuxtLink|VListItem|RowItem|VIcon)\b/)
  })
})

describe('el rojo de borrar', () => {
  it('ningún botón de borrar usa el naranja de los errores', () => {
    const bad = files.flatMap(({ file, source }) =>
      Array.from(source.matchAll(/<VBtn\s([^>]*)>([^<]*)</g), m => m)
        .filter(m => m[1]!.includes('color="error"'))
        .map(m => m[2]!.trim())
        .filter(label =>
          /borrar|eliminar|quitar|vaciar|revocar|desvincular|sacar|remove|clear|unlink/i.test(label)
        )
        .map(label => `${file}: ${label}`)
    )
    expect(bad).toEqual([])
  })

  it('el rojo pleno es sólo del popup que confirma y de la baja de un teléfono', () => {
    const solid = files
      .filter(({ source }) => source.includes('color="danger"'))
      .map(({ file }) => file)
    expect(solid.sort()).toEqual([
      'components/ConfirmRemoveDialog.vue',
      'components/ContactOptOut.vue',
    ])
  })

  it('los dos temas declaran el par, con texto legible', () => {
    const theme = readFileSync(join(APP, 'utils/vuetifyBlueprint.ts'), 'utf8')
    expect(theme.match(/\bdanger: colors\.red\.darken2/g)).toHaveLength(2)
    expect(theme.match(/'danger-ink':/g)).toHaveLength(2)
  })

  it('nadie borra preguntando con la ventana del navegador', () => {
    expect(
      files.filter(({ source }) => /window\.confirm\(/.test(source)).map(({ file }) => file)
    ).toEqual([])
  })
})
