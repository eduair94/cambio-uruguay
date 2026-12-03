import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getCasasContent } from '../../utils/casasDirectory'

/**
 * La barra de Filtros y Orden y su cajón viven en `components/directory/` desde el 2026-12-03: son
 * de todos los directorios, no de autos. Un componente con el nombre viejo no rompe el build (Vue lo
 * dibuja como una etiqueta vacía): la página queda sin filtros y sin error. Por eso se busca acá.
 */
const APP = join(__dirname, '..', '..')
const read = (file: string) => readFileSync(join(APP, file), 'utf8')

function vueFiles(dir: string): string[] {
  return readdirSync(join(APP, dir), { withFileTypes: true }).flatMap(entry => {
    const name = `${dir}/${entry.name}`
    if (entry.isDirectory()) return vueFiles(name)
    return name.endsWith('.vue') ? [name] : []
  })
}

describe('barra de filtros compartida', () => {
  it('nadie usa los nombres de cuando era de autos', () => {
    const old = ['components', 'pages', 'layouts']
      .flatMap(vueFiles)
      .filter(file => /<Cars(?:Toolbar|FilterPanel)\b/.test(read(file)))
    expect(old).toEqual([])
  })

  it('ninguna página confía en d-*-grid: Vuetify no tiene esa utilidad y el bloque no se ve nunca', () => {
    const bad = ['components', 'pages', 'layouts']
      .flatMap(vueFiles)
      .filter(file => /class="[^"]*d-(?:sm|md|lg|xl)-grid/.test(read(file)))
    expect(bad).toEqual([])
  })

  it('se esconde en el escritorio con phone-only, nunca con una utilidad d-* de afuera', () => {
    const bad = ['components', 'pages']
      .flatMap(vueFiles)
      .filter(file => /<DirectoryToolbar\s[^>]*class="[^"]*d-/.test(read(file)))
    expect(bad).toEqual([])
  })

  it('conserva los textos y los data-testid que ya tenía en autos', () => {
    const toolbar = read('components/directory/Toolbar.vue')
    expect(toolbar).toContain("filtersLabel: 'Filtros'")
    for (const id of ['car-toolbar', 'car-filters-trigger', 'car-sort-trigger', 'car-sort-menu'])
      expect(toolbar).toContain(`data-testid="${id}"`)
    const panel = read('components/directory/FilterPanel.vue')
    for (const text of [
      "title: 'Filtros'",
      "closeLabel: 'Cerrar filtros'",
      "clearLabel: 'Limpiar'",
    ])
      expect(panel).toContain(text)
    for (const id of ['car-filters-close', 'car-filters-clear', 'car-filters-apply'])
      expect(panel).toContain(`data-testid="${id}"`)
    expect(panel).toContain("'data-testid': 'car-mobile-filters-dialog'")
  })
})

describe('/casas-de-cambio', () => {
  const src = read('components/CasasComparativa.vue')

  it('título, barra y lista antes que las recomendaciones y el índice por tipo', () => {
    const order = ['<h1', '<DirectoryToolbar', 'casas-methodology', 'casas-row', 'casas-type-all']
    const at = order.map(mark => src.indexOf(mark))
    expect(at.every(index => index > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(src.indexOf('casas-pick-')).toBeGreaterThan(src.indexOf('casas-type-all'))
  })

  it('la metodología y el aviso de cotizaciones van completos en un plegable del servidor', () => {
    const start = src.indexOf('<CollapsibleSection')
    const block = src.slice(start, src.indexOf('</CollapsibleSection>', start))
    expect(block).toContain('c.methodology"')
    expect(block).toContain('c.ratesDisclaimer')
    expect(block).toContain('c.reviewsCaption')
    expect(block).not.toContain('eager')
  })

  it('«Ver las N casas» lleva el foco a la primera casa que aparece', () => {
    expect(src).toContain('@click="showAllRows"')
    const body = src.slice(src.indexOf('async function showAllRows'))
    expect(body.slice(0, body.indexOf('\n}'))).toMatch(
      /'\.casa-mcard'\)\s*\[PHONE_ROWS\][\s\S]*\.focus\(\)/
    )
  })

  it('los textos del cajón existen en los tres idiomas escritos a mano', () => {
    for (const locale of ['es', 'en', 'pt']) {
      const c = getCasasContent(locale)
      expect(c.showResults).toContain('{count}')
      for (const text of [c.filtersLabel, c.closeFilters, c.showResultsOne])
        expect(text.length).toBeGreaterThan(4)
    }
  })
})

describe('/armadores-de-muebles-montevideo', () => {
  const src = read('pages/armadores-de-muebles-montevideo.vue')

  it('la pestaña Precios se dibuja en el servidor: v-show, nunca v-if', () => {
    expect(src).toContain(`v-show="tab === 'precios'"`)
    expect(src).not.toMatch(/v-if="[^"]*tab ===/)
    expect(src).not.toContain('<VTabsWindow')
  })

  it('el conteo de la pestaña Precios se anuncia', () => {
    const goto = src.slice(src.indexOf('class="am-goto"'))
    expect(goto.slice(0, goto.indexOf('</p>'))).toContain('aria-live="polite"')
  })

  it('el descargo sigue en la página', () => {
    expect(src).toContain('no es una recomendación')
    expect(src).toContain('no verificamos calidad, seguros ni garantías')
  })
})
